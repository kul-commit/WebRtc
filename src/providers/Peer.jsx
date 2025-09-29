/**
 * Peer.jsx
 * --------
 * Provides a wrapper around the WebRTC `RTCPeerConnection`.
 * Exposes methods for creating offers/answers, sending streams,
 * handling remote streams, and exchanging ICE candidates.
 *
 * Context + hook: usePeer()
 */

import React, { useMemo, useEffect, useState, useCallback } from "react";

const PeerContext = React.createContext(null);

// Hook to consume PeerContext
export const usePeer = () => React.useContext(PeerContext);

export const PeerProvider = (props) => {
  const [remoteStream, setRemoteStream] = useState(null);

  // Create WebRTC peer connection with Google & Twilio STUN servers
  const peer = useMemo(
    () =>
      new RTCPeerConnection({
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" },
          { urls: "stun:global.stun.twilio.com:3478" },
        ],
      }),
    []
  );

  /** Create an SDP Offer (for initiating a call) */
  const createOffer = useCallback(async () => {
    const offer = await peer.createOffer();
    await peer.setLocalDescription(offer);
    return peer.localDescription; // send this to remote peer
  }, [peer]);

  /** Create an SDP Answer (for responding to an offer) */
  const createAnswer = useCallback(
    async (offer) => {
      await peer.setRemoteDescription(offer);
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      return peer.localDescription; // send this back to caller
    },
    [peer]
  );

  /** Set remote SDP Answer */
  const setRemoteAns = useCallback(
    async (ans) => {
      if (!ans) return;
      await peer.setRemoteDescription(ans);
    },
    [peer]
  );

  /** Send local media stream (audio/video) to peer */
  const sendStream = useCallback(
    async (stream) => {
      if (!stream) return;

      for (const track of stream.getTracks()) {
        // Check if a sender already exists for this track kind
        const sender = peer.getSenders().find(
          (s) => s.track && s.track.kind === track.kind
        );

        if (sender) {
          // Replace the existing track with the new one
          sender.replaceTrack(track);
        } else {
          // Add the track for the first time
          peer.addTrack(track, stream);
        }
      }
    },
    [peer]
  );

  /** Handle incoming media tracks from remote peer */
  const handleTrackEvent = useCallback((ev) => {
    if (ev.streams && ev.streams[0]) {
      setRemoteStream(ev.streams[0]);
    } else if (ev.track) {
      const ms = new MediaStream();
      ms.addTrack(ev.track);
      setRemoteStream(ms);
    }
  }, []);

  // Attach/remove event listeners for remote tracks
  useEffect(() => {
    peer.addEventListener("track", handleTrackEvent);
    return () => {
      peer.removeEventListener("track", handleTrackEvent);
      // Optional: stop all tracks when unmounting
      peer.getSenders().forEach((sender) => {
        if (sender.track) sender.track.stop();
        peer.removeTrack(sender);
      });
    };
  }, [handleTrackEvent, peer]);

  return (
    <PeerContext.Provider
      value={{
        peer,
        createOffer,
        createAnswer,
        setRemoteAns,
        sendStream,
        remoteStream,
      }}
    >
      {props.children}
    </PeerContext.Provider>
  );
};
