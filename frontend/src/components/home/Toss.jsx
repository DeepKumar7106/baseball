import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { createGame } from "../../scripts/game.api"

const flipToss = () => Math.round(Math.random())

export default function Toss({gameDetails, setGameDetails, isToss}) {

    const [tossMode, setTossMode] = useState("color") // defines whether choosing to bat/ball or head/tai
    const [tossDisplayText, setTossDisplayText] = useState("Choose a color for the toss\n") // stores text
    const [isRedirect, setIsRedirect] = useState(false) // defines the state of play button
    const [loading, setLoading] = useState(false) // loading screen
    const navigate = useNavigate()
    
    const handleClick = (choice) => {
        console.log(choice)
        // maping for the colors
        const colorMaps = {
            0 : "blue",
            1 : "red",
            "blue" : "bat",
            "red" : "ball",
        }
        if (tossMode === "color") {
            const randomValue = Math.round(Math.random())
            
            setTossMode("innings")

            let outcomeText = ""
            if (choice !== colorMaps[randomValue]) {
                outcomeText = `You lost the toss!\n$Opponent choose to ${computerSelect()}\n`
                setTossDisplayText(prevText => prevText + outcomeText)
                setIsRedirect(true)
                return
            }
            outcomeText = `$You won the toss!\n$Choose one\n$Blue : Bat\n$Red : Ball\n`
            setTossDisplayText(prevText => prevText + outcomeText)
            // append to the display text
            return
        } else if (tossMode === "innings") {
            setTossDisplayText(prevText => prevText + `$You chose to ${colorMaps[choice]}`)
            setIsRedirect(true)
        }
        
    }

    const navigatePlay = async (details = gameDetails) => {
        if (!isRedirect) {
            return
        }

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
                    <pre className="toss_section__display-tui">
                        {tossDisplayText}
                    </pre>
                    <div className="toss_section__button-box">
                        <div className="toss_section__button-box-options">
                            <div 
                                onClick={() => {handleClick("blue")}}
                                className="toss_section__buttons blue
                            "></div>
                            <div 
                                onClick={() => {handleClick("red")}}
                                className="toss_section__buttons red
                            "></div>
                        </div>
                        <div
                            onClick={() => {navigatePlay({gameDetails})}}
                            className="toss_section__play"
                        >Play</div>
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