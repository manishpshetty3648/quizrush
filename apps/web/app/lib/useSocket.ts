"use client";

import { useEffect, useState } from "react";
import { getSocket } from "./socket";
import type { Socket } from "socket.io-client";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "@quizrush/shared";

export function useSocket(): Socket<ServerToClientEvents, ClientToServerEvents> | null {
  const [socket, setSocket] = useState<Socket<
    ServerToClientEvents,
    ClientToServerEvents
  > | null>(null);

  useEffect(() => {
    const s = getSocket();
    setSocket(s);

    const onConnect = () => console.log("[socket] connected", s.id);
    const onDisconnect = () => console.log("[socket] disconnected");

    s.on("connect", onConnect);
    s.on("disconnect", onDisconnect);

    return () => {
      s.off("connect", onConnect);
      s.off("disconnect", onDisconnect);
    };
  }, []);

  return socket;
}