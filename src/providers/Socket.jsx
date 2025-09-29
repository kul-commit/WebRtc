/**
 * Socket.jsx
 * ----------
 * Provides a singleton Socket.IO client connection to the backend server.
 * Exposes `useSocket()` hook to easily use `socket` anywhere in the app.
 */

import React, { useMemo } from "react";
import { io } from "socket.io-client";

const SocketContext = React.createContext(null);

// Custom hook to access socket instance
export const useSocket = () => React.useContext(SocketContext);

export const SocketProvider = ({ children }) => {
  // Create socket connection only once using useMemo
  const socket = useMemo(
    () =>
      io("http://localhost:8000", {
        transports: ["websocket"], // force WebSocket (better for signaling)
        autoConnect: true,
      }),
    []
  );

  return (
    <SocketContext.Provider value={{ socket }}>
      {children}
    </SocketContext.Provider>
  );
};
