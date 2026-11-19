import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { createGame } from "../../scripts/game.api"

const flipToss = () => Math.round(Math.random())

export default function Toss({gameDetails, setGameDetails, isToss}) {

    const [tossMode, setTossMode] = useState("color") // defines whether choosing to bat/ball or head/tai
    const [tossDisplayText, setTossDisplayText] = useState("") // stores text
    const [buttonChosen, setButtonChosen] = useState(false) // defines the visibility of the text '_'
    const [playerTossResult, setPlayerTossResult] = useState(true) // defines the visibility of the text '_'
    const [loading, setLoading] = useState(false) // loading screen
    const navigate = useNavigate()
    
    const handleClick = (choice) => {
        setButtonChosen(true)
        const choiceList = ["red", "blue"]
        if (tossMode === "color") {
            // update the tossMode
            setTossMode("inningMode")

            // get a random value either 0 or 1 
            const toss = flipToss()

            // compare with the user click
            if (choice !== choiceList[toss]) {
                // user lost the toss 
                setPlayerTossResult(false)
                
                // let the computer select the inning mode 
                const computerChoice = computerSelect()
                setGameDetails({
                    ...gameDetails,
                    inningMode: computerChoice === "ball" ? "batting" : "balling"
                })

                setTossDisplayText(`you have lost the toss.:(\n opponent chose ${computerChoice}`)
                return
            }
            
            // update the UI accordingly
            setTossDisplayText(`you have won the toss\nRed : Bat\nBlue : Ball`)
        } else {
            // if choice is red then bat or else ball
            // update the data packet to set the choice
            const playerChoice = choice === "red" ? "batting" : "balling"
            const updatedGameDetails = {
                ...gameDetails,
                inningMode: playerChoice,
            }

            setGameDetails(updatedGameDetails)
            
            navigatePlay(updatedGameDetails)
        }
    }

    const navigatePlay = async (details = gameDetails) => {
        setLoading(true) 

        try {
            const data = await createGame()

            navigate(`/game`, {
                state: {
                    ...details,
                    gameID: data.gameID,
                    cpuPlayerID: data.cpuPlayerID,
                }
            })
        } catch (error) {
            console.error("Failed to start game:", error)
        } finally {
            setLoading(false)
        }
    }

    return (
        <>
            <section className="toss_section">
                <img src="/imgs/toss.jpg" alt="toss-bg" loading="lazy"/>
                <div className="toss_section__display">
                    <div className="toss_section__display-tui">
                        {/* {outputScreenText} */}
                    </div>
                    <div className="toss_section__button-box">
                        <div className="toss_section__button-box-options">
                            <div className="toss_section__buttons blue"></div>
                            <div className="toss_section__buttons red"></div>
                        </div>
                        <div className="toss_section__play">Play</div>
                    </div>
                </div>
            </section>
        </>
    )
}

const computerSelect = () => {
    const choice = Math.round(Math.random())
    return choice ? "bat" : "ball"
}