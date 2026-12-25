using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;

namespace DreamLand
{
    // 같은 와이파이에서 찾은 방 하나
    public class RoomInfo
    {
        public string Ip;
        public int HostId, Version, Players;
        public float LastSeen;
        public bool SameVersion => Version == NetSession.Version;
        public bool Full => Players >= NetSession.MaxPlayers;
    }

    // 방 자동 찾기: 와이파이 전체에 "열린 방 있어요?" 하고 물어보고, 서버들의 대답을 모아요.
    // (IP 주소를 손으로 치지 않아도 되게 해 줘요)
    public class NetDiscovery
    {
        const float AskEvery = 1f;      // 1초마다 물어봐요
        const float ForgetAfter = 3.5f; // 이만큼 대답이 없으면 목록에서 빼요

        public readonly List<RoomInfo> Rooms = new List<RoomInfo>();
        public bool Running => udp != null;

        UdpClient udp;
        float askTimer, targetTimer;
        readonly List<IPEndPoint> targets = new List<IPEndPoint>();
        readonly byte[] ask = { NetSession.MsgFind, (byte)'D', (byte)'L' };

        public void Start()
        {
            Stop();
            try
            {
                udp = new UdpClient(0);
                udp.EnableBroadcast = true;
            }
            catch (Exception)
            {
                udp = null;
                return;
            }
            NetSession.IgnoreConnReset(udp);
            askTimer = 0f;
            targetTimer = 0f;
        }

        public void Stop()
        {
            if (udp != null)
            {
                try { udp.Close(); } catch { }
                udp = null;
            }
            Rooms.Clear();
        }

        // 매 프레임 불러 줘요. now 는 지금 시각, dt 는 지난 프레임부터 흐른 시간.
        public void Tick(float now, float dt)
        {
            if (udp == null) return;

            targetTimer -= dt;
            if (targetTimer <= 0f)
            {
                targetTimer = 5f;
                FindTargets();
            }

            askTimer -= dt;
            if (askTimer <= 0f)
            {
                askTimer = AskEvery;
                foreach (var t in targets)
                {
                    try { udp.Send(ask, ask.Length, t); }
                    catch (Exception) { }
                }
            }

            Receive(now);
            Rooms.RemoveAll(r => now - r.LastSeen > ForgetAfter);
        }

        // 물어볼 곳: 이 컴퓨터가 연결된 모든 네트워크의 "모두에게" 주소 + 이 컴퓨터 자신
        void FindTargets()
        {
            targets.Clear();
            targets.Add(new IPEndPoint(IPAddress.Broadcast, NetSession.Port));
            targets.Add(new IPEndPoint(IPAddress.Loopback, NetSession.Port));
            try
            {
                foreach (var ni in NetworkInterface.GetAllNetworkInterfaces())
                {
                    if (ni.OperationalStatus != OperationalStatus.Up) continue;
                    if (ni.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;
                    foreach (var ua in ni.GetIPProperties().UnicastAddresses)
                    {
                        if (ua.Address.AddressFamily != AddressFamily.InterNetwork) continue;
                        var mask = ua.IPv4Mask;
                        if (mask == null) continue;
                        byte[] a = ua.Address.GetAddressBytes(), m = mask.GetAddressBytes();
                        if (m[0] == 0) continue;
                        for (int i = 0; i < 4; i++) a[i] |= (byte)~m[i];
                        var ep = new IPEndPoint(new IPAddress(a), NetSession.Port);
                        if (!targets.Contains(ep)) targets.Add(ep);
                    }
                }
            }
            catch (Exception) { }
        }

        void Receive(float now)
        {
            int guard = 0;
            while (udp != null && guard++ < 64)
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

                try
                {
                    if (data.Length < 11 || data[0] != NetSession.MsgRoom || from.Port != NetSession.Port) continue;
                    var r = new BinaryReader(new MemoryStream(data));
                    r.ReadByte();
                    if (r.ReadByte() != 'D' || r.ReadByte() != 'L') continue;
                    int version = r.ReadInt32();
                    int hostId = r.ReadInt32();
                    int players = r.ReadByte();

                    // 같은 서버의 대답이 두 길로 올 수 있어서 HostId 로 하나만 남겨요.
                    var room = Rooms.Find(x => x.HostId == hostId);
                    if (room == null)
                    {
                        room = new RoomInfo { HostId = hostId, Ip = from.Address.ToString() };
                        Rooms.Add(room);
                    }
                    room.Version = version;
                    room.Players = players;
                    room.LastSeen = now;
                }
                catch (Exception) { }
            }
        }
    }
}
