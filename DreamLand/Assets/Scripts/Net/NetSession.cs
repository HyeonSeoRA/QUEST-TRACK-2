using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using UnityEngine;

namespace DreamLand
{
    public enum NetMode { Offline, Host, Client }

    // 서버가 보내는 한 사람(자리)의 상태
    public class SnapEntry
    {
        public int Slot, Hero, Killer;
        public bool Bot, Dead, Fire;
        public Vector3 Pos;
        public float Yaw, Pitch, Hp, Ult, RespawnLeft, Invis, Boost, Slow, Invul;
        public int Kills, Deaths, SkillUses, UltUses;
    }

    // 서버가 1초에 20번 보내는 경기 전체 상태
    public class Snapshot
    {
        public int MatchId;
        public int State;          // 0 준비 중, 1 경기 중, 2 경기 끝
        public float Countdown, TimeLeft;
        public int Blue, Red, Winner;   // Winner: -1 아직, 0 파랑, 1 빨강, 2 무승부
        public int PlayerCount;
        public readonly List<SnapEntry> Entries = new List<SnapEntry>();
    }

    // 온라인 대전의 주고받기를 맡아요. (설치 없이 .NET 에 들어 있는 UDP 를 써요)
    //  - 서버(호스트): 게임을 진짜로 계산하고, 모두에게 상태를 보내요.
    //  - 참가: 내 조작을 서버에 보내고, 서버가 보낸 상태를 화면에 보여 줘요.
    public class NetSession : MonoBehaviour
    {
        public const int Port = 7777;
        public const int Version = 3;
        public const int MaxPlayers = 4;
        const float Timeout = 6f;
        const byte MsgHello = 1, MsgWelcome = 2, MsgInput = 3, MsgSnapshot = 4, MsgBye = 5, MsgRefuse = 6;
        public const byte MsgFind = 7, MsgRoom = 8;   // 방 찾기: "열린 방 있어요?" / "여기 있어요"
        const byte EvDamage = 1, EvKill = 2;

        public static NetSession Instance { get; private set; }

        public NetMode Mode { get; private set; }
        public bool IsHost => Mode == NetMode.Host;
        public bool IsClient => Mode == NetMode.Client;
        public bool Online => Mode != NetMode.Offline;
        public string Status { get; private set; } = "";
        public int MySlot { get; private set; } = -1;
        public bool Connected { get; private set; }
        public int WantHero = -1;
        public int PeerCount => peers.Count;
        public int SnapshotsReceived { get; private set; }

        class Peer
        {
            public IPEndPoint Ep;
            public int Slot;
            public float LastHeard;
            public int Hero = -1;
        }

        struct NetEvent
        {
            public uint Id;
            public byte Type, A, B;
            public float Amount;
            public bool Head;
            public Vector3 Point;
            public float Time;
        }

        DreamLandGame game;
        UdpClient udp;
        readonly List<Peer> peers = new List<Peer>();
        readonly List<NetEvent> events = new List<NetEvent>();
        int hostId;
        uint nextEvent = 1, lastEventSeen, snapSeq, lastSnapSeq;
        IPEndPoint server;
        float lastHeard, helloTimer, sendTimer;
        readonly MemoryStream outStream = new MemoryStream(2048);
        BinaryWriter w;
        readonly Snapshot snap = new Snapshot();

        public static NetSession Create(DreamLandGame g)
        {
            var s = g.gameObject.AddComponent<NetSession>();
            s.game = g;
            s.w = new BinaryWriter(s.outStream);
            Instance = s;
            return s;
        }

        void OnDestroy()
        {
            Stop();
            if (Instance == this) Instance = null;
        }

        // ================= 시작 / 끝 =================

        public bool StartHost()
        {
            Stop();
            try
            {
                // 시험용: -dreamland-loopback 이면 이 컴퓨터 안에서만 열어요. (방화벽 창이 안 떠요)
                bool loopback = Array.IndexOf(Environment.GetCommandLineArgs(), "-dreamland-loopback") >= 0;
                udp = loopback ? new UdpClient(new IPEndPoint(IPAddress.Loopback, Port)) : new UdpClient(Port);
            }
            catch (Exception e)
            {
                Status = "서버를 열지 못했어요: " + e.Message;
                udp = null;
                return false;
            }
            IgnoreConnReset(udp);
            Mode = NetMode.Host;
            hostId = UnityEngine.Random.Range(1, int.MaxValue);
            MySlot = 0;
            Connected = true;
            Status = "서버를 열었어요";
            Combatant.Authority = true;
            Combatant.Damaged += OnDamaged;
            Combatant.Killed += OnKilled;
            return true;
        }

        public bool StartClient(string ip)
        {
            Stop();
            if (!IPAddress.TryParse((ip ?? "").Trim(), out var addr))
            {
                Status = "IP 주소가 올바르지 않아요. 예: 192.168.0.5";
                return false;
            }
            try
            {
                udp = new UdpClient(0);
            }
            catch (Exception e)
            {
                Status = "연결을 시작하지 못했어요: " + e.Message;
                udp = null;
                return false;
            }
            IgnoreConnReset(udp);
            server = new IPEndPoint(addr, Port);
            Mode = NetMode.Client;
            Connected = false;
            MySlot = -1;
            Status = "연결하는 중...";
            lastHeard = Time.unscaledTime;
            helloTimer = 0f;
            lastEventSeen = 0;
            lastSnapSeq = 0;
            SnapshotsReceived = 0;
            Combatant.Authority = false;
            return true;
        }

        public void Stop()
        {
            if (udp != null)
            {
                try
                {
                    if (IsClient && Connected) SendSimple(MsgBye, server);
                    if (IsHost) foreach (var p in peers) SendSimple(MsgBye, p.Ep);
                }
                catch { }
                udp.Close();
                udp = null;
            }
            if (IsHost)
            {
                Combatant.Damaged -= OnDamaged;
                Combatant.Killed -= OnKilled;
            }
            peers.Clear();
            events.Clear();
            Mode = NetMode.Offline;
            Connected = false;
            MySlot = -1;
            WantHero = -1;
            Combatant.Authority = true;
        }

        // 윈도우에서 상대가 꺼졌을 때 받기가 멈추는 문제를 막아요.
        internal static void IgnoreConnReset(UdpClient u)
        {
            try
            {
                const int SioUdpConnReset = -1744830452;
                u.Client.IOControl(SioUdpConnReset, new byte[] { 0 }, null);
            }
            catch { }
        }

        // 이 컴퓨터의 IP 주소 (친구에게 알려 줄 주소)
        public static string LocalIp()
        {
            string best = null;
            try
            {
                foreach (var a in Dns.GetHostEntry(Dns.GetHostName()).AddressList)
                {
                    if (a.AddressFamily != AddressFamily.InterNetwork || IPAddress.IsLoopback(a)) continue;
                    string s = a.ToString();
                    if (s.StartsWith("192.168.")) return s;
                    if (best == null || s.StartsWith("10.")) best = s;
                }
            }
            catch { }
            return best ?? "127.0.0.1";
        }

        // ================= 매 프레임 =================

        void Update()
        {
            if (udp == null) return;
            Receive();
            if (udp == null) return;

            float now = Time.unscaledTime;
            float udt = Time.unscaledDeltaTime;

            if (IsHost)
            {
                for (int i = peers.Count - 1; i >= 0; i--)
                {
                    if (now - peers[i].LastHeard <= Timeout) continue;
                    int slot = peers[i].Slot;
                    peers.RemoveAt(i);
                    game.OnPeerLeft(slot);
                }
                sendTimer -= udt;
                if (sendTimer <= 0f)
                {
                    sendTimer = 0.05f;
                    SendSnapshots();
                }
                events.RemoveAll(e => now - e.Time > 1.5f);
            }
            else if (IsClient)
            {
                if (!Connected)
                {
                    helloTimer -= udt;
                    if (helloTimer <= 0f)
                    {
                        helloTimer = 0.5f;
                        Begin(MsgHello);
                        w.Write(Version);
                        Send(server);
                    }
                }
                else
                {
                    sendTimer -= udt;
                    if (sendTimer <= 0f)
                    {
                        sendTimer = 1f / 30f;
                        SendInput();
                    }
                }
                if (now - lastHeard > Timeout)
                {
                    string msg = Connected ? "서버와 연결이 끊겼어요" : "서버를 찾지 못했어요. 방화벽을 확인해 주세요";
                    Stop();
                    Status = msg;
                    game.OnDisconnected(msg);
                }
            }
        }

        void Receive()
        {
            int guard = 0;
            while (udp != null && guard++ < 256)
            {
                int available;
                try { available = udp.Available; }
                catch { return; }
                if (available <= 0) return;

                IPEndPoint from = null;
                byte[] data;
                try { data = udp.Receive(ref from); }
                catch (SocketException) { continue; }
                catch (ObjectDisposedException) { return; }

                try { Handle(data, from); }
                catch (Exception e) { Debug.LogWarning("[DreamLand] 이상한 데이터를 받았어요: " + e.Message); }
            }
        }

        void Handle(byte[] data, IPEndPoint from)
        {
            if (data.Length == 0) return;
            var r = new BinaryReader(new MemoryStream(data));
            byte type = r.ReadByte();
            float now = Time.unscaledTime;

            if (IsHost)
            {
                // 방 찾기 질문에는 누구에게나 대답해요.
                if (type == MsgFind)
                {
                    if (data.Length < 3 || data[1] != 'D' || data[2] != 'L') return;
                    Begin(MsgRoom);
                    w.Write((byte)'D');
                    w.Write((byte)'L');
                    w.Write(Version);
                    w.Write(hostId);
                    w.Write((byte)(peers.Count + 1));
                    Send(from);
                    return;
                }
                var peer = peers.Find(p => p.Ep.Equals(from));
                if (type == MsgHello)
                {
                    int version = r.ReadInt32();
                    if (version != Version)
                    {
                        Begin(MsgRefuse);
                        w.Write((byte)1);
                        Send(from);
                        return;
                    }
                    if (peer == null)
                    {
                        int slot = FreeSlot();
                        if (slot < 0)
                        {
                            Begin(MsgRefuse);
                            w.Write((byte)0);
                            Send(from);
                            return;
                        }
                        peer = new Peer { Ep = from, Slot = slot };
                        peers.Add(peer);
                        game.OnPeerJoined(slot);
                    }
                    peer.LastHeard = now;
                    Begin(MsgWelcome);
                    w.Write((byte)peer.Slot);
                    Send(from);
                }
                else if (peer != null)
                {
                    peer.LastHeard = now;
                    if (type == MsgInput)
                    {
                        int hero = r.ReadSByte();
                        byte flags = r.ReadByte();
                        var input = new NetInput
                        {
                            Pos = new Vector3(r.ReadSingle(), r.ReadSingle(), r.ReadSingle()),
                            Yaw = r.ReadSingle(),
                            Pitch = r.ReadSingle(),
                            SkillCount = r.ReadUInt16(),
                            UltCount = r.ReadUInt16(),
                            Fire = (flags & 1) != 0,
                            Alive = (flags & 2) != 0,
                        };
                        peer.Hero = hero;
                        game.OnPeerInput(peer.Slot, hero, input);
                    }
                    else if (type == MsgBye)
                    {
                        peers.Remove(peer);
                        game.OnPeerLeft(peer.Slot);
                    }
                }
            }
            else if (IsClient)
            {
                if (from.Port != Port) return;
                lastHeard = now;
                if (type == MsgWelcome)
                {
                    MySlot = r.ReadByte();
                    if (!Connected)
                    {
                        Connected = true;
                        Status = "서버에 들어왔어요";
                        game.OnClientWelcome();
                    }
                }
                else if (type == MsgRefuse)
                {
                    byte reason = r.ReadByte();
                    string msg = reason == 1 ? "서버와 게임 버전이 달라요. 같은 exe 를 써 주세요" : "서버가 꽉 찼어요 (최대 4명)";
                    Stop();
                    Status = msg;
                    game.OnDisconnected(msg);
                }
                else if (type == MsgSnapshot && Connected)
                {
                    ReadSnapshot(r);
                }
                else if (type == MsgBye)
                {
                    Stop();
                    Status = "서버가 닫혔어요";
                    game.OnDisconnected(Status);
                }
            }
        }

        int FreeSlot()
        {
            foreach (int s in new[] { 1, 2, 3 })
            {
                if (!peers.Exists(p => p.Slot == s)) return s;
            }
            return -1;
        }

        public int PeerHero(int slot)
        {
            var p = peers.Find(x => x.Slot == slot);
            return p != null ? p.Hero : -1;
        }

        public bool SlotHasPeer(int slot) => peers.Exists(p => p.Slot == slot);

        // ================= 보내기 =================

        void Begin(byte type)
        {
            outStream.SetLength(0);
            w.Write(type);
        }

        void Send(IPEndPoint to)
        {
            w.Flush();
            try { udp.Send(outStream.GetBuffer(), (int)outStream.Length, to); }
            catch (Exception) { }
        }

        void SendSimple(byte type, IPEndPoint to)
        {
            Begin(type);
            Send(to);
        }

        void SendInput()
        {
            var me = game.Player;
            Begin(MsgInput);
            w.Write((sbyte)WantHero);
            byte flags = 0;
            if (me != null && me.Input.Fire) flags |= 1;
            if (me != null && !me.IsDead) flags |= 2;
            w.Write(flags);
            Vector3 p = me != null ? me.transform.position : Vector3.zero;
            w.Write(p.x);
            w.Write(p.y);
            w.Write(p.z);
            w.Write(me != null ? me.Yaw : 0f);
            w.Write(me != null ? me.Pitch : 0f);
            w.Write((ushort)(me != null ? me.SkillUses : 0));
            w.Write((ushort)(me != null ? me.UltUses : 0));
            Send(server);
        }

        void SendSnapshots()
        {
            if (peers.Count == 0) return;
            snapSeq++;
            Begin(MsgSnapshot);
            w.Write(snapSeq);
            w.Write(game.MatchId);
            w.Write((byte)game.NetStateCode);
            w.Write(game.CountdownLeft);
            w.Write(game.TimeLeft);
            w.Write((byte)game.BlueScore);
            w.Write((byte)game.RedScore);
            w.Write((sbyte)game.Winner);
            w.Write((byte)(peers.Count + 1));

            var slots = game.Slots;
            int count = 0;
            for (int i = 0; i < slots.Length; i++) if (slots[i] != null) count++;
            w.Write((byte)count);
            for (int i = 0; i < slots.Length; i++)
            {
                var c = slots[i];
                if (c == null) continue;
                w.Write((byte)i);
                w.Write((byte)c.Def.Id);
                byte flags = 0;
                if (c.IsBot) flags |= 1;
                if (c.IsDead) flags |= 2;
                if (c.Input.Fire) flags |= 4;
                w.Write(flags);
                Vector3 p = c.transform.position;
                w.Write(p.x);
                w.Write(p.y);
                w.Write(p.z);
                w.Write(c.Yaw);
                w.Write(c.Pitch);
                w.Write(c.Hp);
                w.Write(c.UltCharge);
                w.Write(c.RespawnLeft);
                w.Write(c.InvisibleLeft);
                w.Write(c.BoostLeft);
                w.Write(c.SlowLeft);
                w.Write(c.InvulnerableLeft);
                w.Write((byte)Mathf.Clamp(c.Kills, 0, 255));
                w.Write((byte)Mathf.Clamp(c.Deaths, 0, 255));
                w.Write((ushort)c.SkillUses);
                w.Write((ushort)c.UltUses);
                w.Write((sbyte)(c.LastKiller != null ? c.LastKiller.Slot : -1));
            }

            int evCount = Mathf.Min(events.Count, 40);
            w.Write((byte)evCount);
            for (int i = events.Count - evCount; i < events.Count; i++)
            {
                var e = events[i];
                w.Write(e.Id);
                w.Write(e.Type);
                w.Write(e.A);
                w.Write(e.B);
                w.Write(e.Amount);
                w.Write(e.Head);
                w.Write(e.Point.x);
                w.Write(e.Point.y);
                w.Write(e.Point.z);
            }

            foreach (var peer in peers) Send(peer.Ep);
        }

        void ReadSnapshot(BinaryReader r)
        {
            uint seq = r.ReadUInt32();
            if (seq <= lastSnapSeq && lastSnapSeq - seq < 1000) return;   // 늦게 도착한 옛 상태는 버려요
            lastSnapSeq = seq;
            SnapshotsReceived++;

            snap.MatchId = r.ReadInt32();
            snap.State = r.ReadByte();
            snap.Countdown = r.ReadSingle();
            snap.TimeLeft = r.ReadSingle();
            snap.Blue = r.ReadByte();
            snap.Red = r.ReadByte();
            snap.Winner = r.ReadSByte();
            snap.PlayerCount = r.ReadByte();

            int count = r.ReadByte();
            while (snap.Entries.Count < count) snap.Entries.Add(new SnapEntry());
            while (snap.Entries.Count > count) snap.Entries.RemoveAt(snap.Entries.Count - 1);
            for (int i = 0; i < count; i++)
            {
                var e = snap.Entries[i];
                e.Slot = r.ReadByte();
                e.Hero = r.ReadByte();
                byte flags = r.ReadByte();
                e.Bot = (flags & 1) != 0;
                e.Dead = (flags & 2) != 0;
                e.Fire = (flags & 4) != 0;
                e.Pos = new Vector3(r.ReadSingle(), r.ReadSingle(), r.ReadSingle());
                e.Yaw = r.ReadSingle();
                e.Pitch = r.ReadSingle();
                e.Hp = r.ReadSingle();
                e.Ult = r.ReadSingle();
                e.RespawnLeft = r.ReadSingle();
                e.Invis = r.ReadSingle();
                e.Boost = r.ReadSingle();
                e.Slow = r.ReadSingle();
                e.Invul = r.ReadSingle();
                e.Kills = r.ReadByte();
                e.Deaths = r.ReadByte();
                e.SkillUses = r.ReadUInt16();
                e.UltUses = r.ReadUInt16();
                e.Killer = r.ReadSByte();
            }
            game.ApplySnapshot(snap);

            int evCount = r.ReadByte();
            for (int i = 0; i < evCount; i++)
            {
                uint id = r.ReadUInt32();
                byte type = r.ReadByte();
                byte a = r.ReadByte();
                byte b = r.ReadByte();
                float amount = r.ReadSingle();
                bool head = r.ReadBoolean();
                var point = new Vector3(r.ReadSingle(), r.ReadSingle(), r.ReadSingle());
                if (id <= lastEventSeen) continue;   // 이미 본 일
                lastEventSeen = id;
                if (type == EvDamage) game.ApplyNetDamage(a, b, amount, head, point);
                else if (type == EvKill) game.ApplyNetKill(a, b);
            }
        }

        // ================= 서버: 일어난 일 기록 =================

        void AddEvent(byte type, int a, int b, float amount, bool head, Vector3 point)
        {
            events.Add(new NetEvent
            {
                Id = nextEvent++,
                Type = type,
                A = (byte)(a < 0 ? 255 : a),
                B = (byte)(b < 0 ? 255 : b),
                Amount = amount,
                Head = head,
                Point = point,
                Time = Time.unscaledTime,
            });
        }

        void OnDamaged(Combatant target, Combatant source, float amount, bool head, Vector3 point)
        {
            AddEvent(EvDamage, target.Slot, source != null ? source.Slot : -1, amount, head, point);
        }

        void OnKilled(Combatant killer, Combatant victim)
        {
            AddEvent(EvKill, killer != null ? killer.Slot : -1, victim.Slot, 0f, false, Vector3.zero);
        }
    }
}
