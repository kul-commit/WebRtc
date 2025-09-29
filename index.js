/**
 * Google Meet Clone – Backend Signaling Server
 * --------------------------------------------
 * This server uses Express + Socket.IO to manage signaling between peers.
 * It does NOT handle media data directly (video/audio streams go peer-to-peer
 * via WebRTC). Instead, this acts as a "middleman" for exchanging offers,
 * answers, and ICE candidates needed to establish a direct WebRTC connection.
 */

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

// Initialize an Express app
const app = express();
app.use(express.json());

// Create an HTTP server and attach Express to it
const server = http.createServer(app);

// Initialize Socket.IO on top of the HTTP server
// CORS is set to allow frontend dev server (localhost:3000 typically)
const io = new Server(server, {
  cors: {
    origin: true,
    methods: ["GET", "POST"],
  },
});

/**
 * Maps for tracking connected clients
 * ------------------------------------
 * emailToSocketMapping: maps user email → socket id
 * socketToEmailMapping: maps socket id → user email
 *
 * These are used so we can send signaling messages to specific users
 * by looking up their socket IDs.
 */
const emailToSocketMapping = new Map();
const socketToEmailMapping = new Map();

/**
 * When a new client connects via Socket.IO
 */
io.on("connection", (socket) => {
  console.log("new connection", socket.id);

  /**
   * Event: "join-room"
   * Fired by client when they want to join a room
   * Payload: { roomId, emailId }
   */
  socket.on("join-room", (data) => {
    const { roomId, emailId } = data;
    if (!roomId || !emailId) return;

    console.log("User", emailId, "Joined Room", roomId);

    // Save mappings for this user
    emailToSocketMapping.set(emailId, socket.id);
    socketToEmailMapping.set(socket.id, emailId);

    // Join the socket.io "room"
    socket.join(roomId);

    // Notify the user that they joined successfully
    socket.emit("joined-room", { roomId });

    // Notify all other participants in the room
    socket.to(roomId).emit("user-joined", { emailId });
  });

  /**
   * Event: "call-user"
   * Fired when caller sends an SDP offer to another user
   * Payload: { emailId: targetUserEmail, offer }
   */
  socket.on("call-user", (data) => {
    const { emailId, offer } = data;

    // Identify caller and recipient socket IDs
    const fromEmail = socketToEmailMapping.get(socket.id);
    const socketId = emailToSocketMapping.get(emailId);

    if (socketId) {
      // Forward the offer to the intended recipient
      io.to(socketId).emit("incoming-call", { from: fromEmail, offer });
    }
  });

  /**
   * Event: "call-accepted"
   * Fired when callee responds to an SDP offer with an SDP answer
   * Payload: { emailId: callerEmail, ans }
   */
  socket.on("call-accepted", (data) => {
    const { emailId, ans } = data;
    const socketId = emailToSocketMapping.get(emailId);

    if (socketId) {
      // Send the answer back to the original caller
      io.to(socketId).emit("call-accepted", { ans });
    }
  });

  /**
   * Event: "ice-candidate"
   * Fired when a peer has a new ICE candidate to share
   * Payload: { to: targetUserEmail, candidate }
   */
  socket.on("ice-candidate", (data) => {
    const { to, candidate } = data;
    const socketId = emailToSocketMapping.get(to);
    const from = socketToEmailMapping.get(socket.id);

    if (socketId) {
      // Forward the ICE candidate to the target user
      io.to(socketId).emit("ice-candidate", { from, candidate });
    }
  });

  /**
   * Event: "disconnect"
   * Automatically fired when a client disconnects
   * Cleanup the maps so we don’t store stale socket/email references
   */
  socket.on("disconnect", () => {
    const email = socketToEmailMapping.get(socket.id);
    console.log("socket disconnected", socket.id, email);

    if (email) {
      emailToSocketMapping.delete(email);
    }
    socketToEmailMapping.delete(socket.id);

    // Optionally, you could notify others in the room that this user left
    // socket.broadcast.emit("user-left", { emailId: email });
  });
});

/**
 * Start the server
 */
const PORT = 8000;
server.listen(PORT, () => {
  console.log(`Express + Socket.IO server running on port ${PORT}`);
});
