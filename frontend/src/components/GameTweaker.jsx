import Toss from "./home/Toss";
import BallCountSelector from "./BallCountSelector";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import cpu from '/imgs/cpu.svg'
import player from '/imgs/player.svg'
import multiplayer from '/imgs/multiplayer.svg'

export default function GameTweaker({ gameDetails, setGameDetails }) {
    const [isMode, setIsMode] = useState(false)
    const [isToss, setIsToss] = useState(false)
    const { isAuthenticated } = useAuth()
    const navigate = useNavigate()

    const handleSinglePlayer = () => {
        if (!isAuthenticated) {
            navigate('/auth')
            return
        }

        setGameDetails({
            ...gameDetails,
            gameMode : "singlePlayer",
            opponent: "cpu",
        })
        setIsMode(true) // when true there will visual update using isMode && className = active
    }

    const handlePlay = () => {
        if (!isAuthenticated) {
            navigate('/auth')
            return
        }

        // if the mode is selected then allowed or else throw an error
        if (!isMode) {
            // visual update saying to select the mode
            alert("Select mode!")
            return
        }
        setIsToss(true)

    }

    return (
        <>
            <section className="section__game">
                    <div className="section__game__mode-wrapper">
                        <div className="section__game__mode-display">
                            <p className="section__game__mode-display-text">Select the mode you would like to play</p>
                        </div>
                        <div className="section__game__buttons">
                            <div 
                                className="game-mode mode-button single"
                                onClick={handleSinglePlayer}
                            >
                                <img src={cpu} alt="against cpu" />
                            </div>
                            <div className="game-mode mode-button friend"
                                onClick={() => {navigate("/matchmaking")}}
                            >
                                <img src={player} alt="against player" />
                            </div>
                            <div className="game-mode mode-button team">
                                <img src={multiplayer} alt="Team mode" />
                            </div>
                        </div>
                    </div>
                </section>


                    {/* Ball count selector component */}
                    {isMode && <BallCountSelector handlePlay={handlePlay} gameDetails={gameDetails} setGameDetails={setGameDetails}></BallCountSelector>}
                    
                    {(isMode && isToss) && <Toss 
                        gameDetails = {gameDetails} setGameDetails = {setGameDetails} isToss = {isToss}
                    ></Toss>}
        </>
    )
}