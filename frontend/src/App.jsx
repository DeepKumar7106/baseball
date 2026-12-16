import { BrowserRouter, Routes, Route } from "react-router-dom"
import Home from "./pages/Home"
import Game from "./pages/Game"
import Auth from "./pages/Auth"
import Profile from "./pages/Profile"
import Scoreboard from "./pages/Scoreboard"
import Search from "./pages/Search"
import PlayerDetails from "./pages/PlayerDetails"
import OnlineGame from "./pages/OnlineGame"
import { SocketProvider } from "./context/SocketContext"
import ProtectedLayout from "./layout/ProtectedLayout"
import OnlineMatchMaking from "./pages/OnlineMatchMaking"


function App() {
  return (
    <BrowserRouter>
      <SocketProvider>
        <Routes>
          <Route element={<ProtectedLayout />}>
            <Route path="/" element= {<Home /> } />
            <Route path="/auth" element= {<Auth /> } />
            <Route path="/game" element= {<Game /> } />
            <Route path="/me" element={<Profile />} />
            <Route path="/u/:playerTag" element={<PlayerDetails />} />
            <Route path="/search" element={<Search />} />
            <Route path="/scoreboard" element={<Scoreboard />} />
            <Route path="/match/:matchId" element={<OnlineGame />} />
            <Route path="/matchmaking" element={<OnlineMatchMaking />} />
          </Route>
        </Routes>
      </SocketProvider>
    </BrowserRouter>
    
  )
}

export default App
