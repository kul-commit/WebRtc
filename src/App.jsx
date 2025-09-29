/**
 * App.jsx
 * -------
 * Root component of the frontend.
 * Wraps the entire app with:
 *   - SocketProvider (manages Socket.IO connection)
 *   - PeerProvider (manages WebRTC peer connection)
 *
 * Uses React Router for navigation between:
 *   - Home page (join/create a room)
 *   - Room page (actual video call)
 */

import "./App.css";
import { Routes, Route } from "react-router-dom";
import { Home } from "./pages/Home";
import { SocketProvider } from "./providers/Socket";
import { Room } from "./pages/Room";
import { PeerProvider } from "./providers/Peer";

function App() {
  return (
    <div className="App">
      {/* Provide Socket.IO and WebRTC context to all components */}
      <SocketProvider>
        <PeerProvider>
          <Routes>
            {/* Landing page: enter email + room ID */}
            <Route path="/" element={<Home />} />
            {/* Video call page: actual room with local/remote streams */}
            <Route path="/room/:roomId" element={<Room />} />
          </Routes>
        </PeerProvider>
      </SocketProvider>
    </div>
  );
}

export default App;
