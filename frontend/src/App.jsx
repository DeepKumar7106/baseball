import { BrowserRouter, Routes, Route } from "react-router-dom"
import Home from "./pages/Home"
import Game from "./pages/Game"
import Auth from "./pages/Auth"
import Profile from "./pages/Profile"
import Scoreboard from "./pages/Scoreboard"
import Search from "./pages/Search"
import PlayerDetails from "./pages/PlayerDetails"


function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element= {<Home /> } />
        <Route path="/auth" element= {<Auth /> } />
        <Route path="/game" element= {<Game /> } />
        <Route path="/me" element={<Profile />} />
        <Route path="/u/:playerTag" element={<PlayerDetails />} />
        <Route path="/search" element={<Search />} />
        <Route path="/scoreboard" element={<Scoreboard />} />
      </Routes>
      
    </BrowserRouter>
    
  )
}

export default App
