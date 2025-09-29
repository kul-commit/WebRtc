/**
 * Home.jsx
 * --------
 * Landing page where users enter their email + room ID.
 * On submit:
 *   - Emits "join-room" via socket
 *   - Stores email/room in sessionStorage
 *   - Navigates to /room/:roomId once joined
 */

import React, { useState, useEffect, useCallback } from "react";
import { useSocket } from "../providers/Socket";
import { useNavigate } from "react-router-dom";
import "../index.css";

export const Home = () => {
  const { socket } = useSocket();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [roomId, setRoomId] = useState("");

  /** Handle server response when we successfully join a room */
  const handleRoomJoined = useCallback(
    ({ roomId }) => {
      sessionStorage.setItem("email", email);
      sessionStorage.setItem("roomId", roomId);
      navigate(`/room/${roomId}`);
    },
    [navigate, email]
  );

  // Subscribe/unsubscribe to socket event
  useEffect(() => {
    socket.on("joined-room", handleRoomJoined);
    return () => {
      socket.off("joined-room", handleRoomJoined);
    };
  }, [handleRoomJoined, socket]);

  /** Emit join-room event */
  const handleJoinRoom = () => {
    if (!email || !roomId) {
      alert("Please enter both email and room id");
      return;
    }
    sessionStorage.setItem("email", email);
    socket.emit("join-room", { emailId: email, roomId });
  };

  return (
    <div className="homepage-container">
      <div className="card">
        <h2>QuickMeet</h2>
        <p>Create or join a room to start video calling</p>
        <div className="input-group">
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            placeholder="your email"
            className="input"
          />
          <input
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            type="text"
            placeholder="room code"
            className="input"
          />
          <button className="btn" onClick={handleJoinRoom}>
            Enter room
          </button>
        </div>
      </div>
    </div>
  );
};
