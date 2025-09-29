/**
 * Room.jsx
 * --------
 * Video call screen. Handles:
 *   - Joining a room via socket
 *   - Sending/receiving offers, answers, ICE candidates
 *   - Capturing and displaying local/remote video streams
 */

import React, {
  useEffect,
  useCallback,
  useState,
  useRef,
  useMemo,
} from "react";
import { useSocket } from "../providers/Socket";
import { usePeer } from "../providers/Peer";
import { useParams, useNavigate } from "react-router-dom";
import "../index.css";

export const Room = () => {
  const { socket } = useSocket();
  const {
    peer,
    createOffer,
    createAnswer,
    setRemoteAns,
    sendStream,
    remoteStream,
  } = usePeer();

  const { roomId } = useParams();
  const navigate = useNavigate();

  const [myStream, setMyStream] = useState(null);
  const [remoteEmailId, setRemoteEmailId] = useState(null);
  const [connectedUserEmails, setConnectedUserEmails] = useState([]);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  // Email of current user (stored in sessionStorage on Home page)
  const localEmail = useMemo(() => sessionStorage.getItem("email"), []);

  /** Join room once page loads */
  useEffect(() => {
    if (!localEmail || !roomId) {
      navigate("/"); // redirect if no identity
      return;
    }
    socket.emit("join-room", { emailId: localEmail, roomId });
  }, [localEmail, roomId, socket, navigate]);

  /** Bind local video stream to <video> element */
  useEffect(() => {
    if (localVideoRef.current && myStream) {
      localVideoRef.current.srcObject = myStream;
    }
  }, [myStream]);

  /** Bind remote stream to <video> element */
  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  /** Handle when a new user joins the room */
  const handleNewUserJoined = useCallback(
    async ({ emailId }) => {
      if (!emailId || emailId === localEmail) return;
      console.log("new user joined", emailId);

      setConnectedUserEmails((prev) => Array.from(new Set([...prev, emailId])));
      setRemoteEmailId(emailId);

      // Initiate call with new user
      try {
        const offer = await createOffer();
        socket.emit("call-user", { emailId, offer });
      } catch (err) {
        console.error("failed to create/send offer", err);
      }
    },
    [createOffer, socket, localEmail]
  );

  /** Handle when receiving an offer from another user */
  const handleIncomingCall = useCallback(
    async ({ from, offer }) => {
      if (!from || !offer) return;
      console.log("incoming call from", from);
      setRemoteEmailId(from);

      try {
        const ans = await createAnswer(offer);
        socket.emit("call-accepted", { emailId: from, ans });
      } catch (err) {
        console.error("failed to create/send answer", err);
      }
    },
    [createAnswer, socket]
  );

  /** Handle when our offer is accepted */
  const handleCallAccepted = useCallback(
    async ({ ans }) => {
      if (!ans) return;
      console.log("call accepted");
      try {
        await setRemoteAns(ans);
      } catch (err) {
        console.error("failed to set remote answer", err);
      }
    },
    [setRemoteAns]
  );

  /** Handle remote ICE candidate received from socket */
  const handleRemoteIce = useCallback(
    ({ from, candidate }) => {
      if (!candidate) return;
      try {
        peer.addIceCandidate(candidate).catch((e) => {
          console.warn("addIceCandidate warning:", e);
        });
      } catch (err) {
        console.error("Error adding remote ice candidate", err);
      }
    },
    [peer]
  );

  /** Setup/cleanup socket listeners */
  useEffect(() => {
    socket.on("user-joined", handleNewUserJoined);
    socket.on("incoming-call", handleIncomingCall);
    socket.on("call-accepted", handleCallAccepted);
    socket.on("ice-candidate", handleRemoteIce);

    return () => {
      socket.off("user-joined", handleNewUserJoined);
      socket.off("incoming-call", handleIncomingCall);
      socket.off("call-accepted", handleCallAccepted);
      socket.off("ice-candidate", handleRemoteIce);
    };
  }, [
    socket,
    handleNewUserJoined,
    handleIncomingCall,
    handleCallAccepted,
    handleRemoteIce,
  ]);

  /** Handle renegotiation when needed (e.g. new track added) */
  useEffect(() => {
    const negotiationHandler = async () => {
      if (!remoteEmailId) {
        console.warn("negotiationneeded but no remoteEmailId set");
        return;
      }
      try {
        const offer = await createOffer();
        socket.emit("call-user", { emailId: remoteEmailId, offer });
      } catch (err) {
        console.error("negotiation handler error", err);
      }
    };
    peer.addEventListener("negotiationneeded", negotiationHandler);
    return () => {
      peer.removeEventListener("negotiationneeded", negotiationHandler);
    };
  }, [peer, createOffer, socket, remoteEmailId]);

  /** Listen for local ICE candidates and send them over socket */
  useEffect(() => {
    const handler = (ev) => {
      if (ev.candidate && remoteEmailId) {
        socket.emit("ice-candidate", {
          to: remoteEmailId,
          candidate: ev.candidate,
        });
      }
    };
    peer.addEventListener("icecandidate", handler);
    return () => {
      peer.removeEventListener("icecandidate", handler);
    };
  }, [peer, socket, remoteEmailId]);

  /** Request access to user's camera & mic */
  const getUserMediaStream = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: true,
      });
      setMyStream(stream);
    } catch (err) {
      console.error("unable to get media", err);
      alert("Unable to access camera/microphone. Check permissions.");
    }
  }, []);

  // Run once on mount
  useEffect(() => {
    getUserMediaStream();
  }, [getUserMediaStream]);

  /** Send our local stream to peer */
  const handleSendMyStream = useCallback(async () => {
    if (!myStream) {
      alert("No local stream available");
      return;
    }
    try {
      await sendStream(myStream);
    } catch (err) {
      console.error("sendStream failed", err);
    }
  }, [myStream, sendStream]);

  return (
    <div className="room-page">
      <div className="room-top">
        <h2>Room: {roomId}</h2>
        <div className="meta">
          <div className="badge">You: {localEmail}</div>
          <div className="badge">Connected: {connectedUserEmails.length}</div>
        </div>
      </div>

      <div className="videos-grid">
        {/* Local video */}
        <div className="video-card">
          <h4>Your video</h4>
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="video-el"
          />
          <div className="controls">
            <button className="btn" onClick={getUserMediaStream}>
              Restart Camera
            </button>
            <button className="btn" onClick={handleSendMyStream}>
              Send my video
            </button>
          </div>
        </div>

        {/* Remote video */}
        <div className="video-card">
          <h4>Remote video {remoteEmailId ? `(${remoteEmailId})` : ""}</h4>
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="video-el"
          />
          <div className="controls">
            <div className="hint">
              Remote stream will appear after connection is established
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
