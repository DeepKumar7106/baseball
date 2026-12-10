import { lazy, useState } from "react"
import { useNavigate } from "react-router-dom"
import { createGame } from "../../scripts/game.api"

const flipToss = () => Math.round(Math.random())

export default function Toss({gameDetails, setGameDetails, isToss}) {

    const [tossMode, setTossMode] = useState("color") // defines whether choosing to bat/ball or head/tai
    const [tossDisplayText, setTossDisplayText] = useState("Choose a color for the toss\n") // stores text
    const [isRedirect, setIsRedirect] = useState(false) // defines the state of play button
    const [loading, setLoading] = useState(false) // loading screen
    const [inning, setInning] = useState("batting") // inning mode
    const navigate = useNavigate()
    
    const handleClick = (choice) => {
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
                const computerChoice = computerSelect()
                outcomeText = `You lost the toss!\n$Opponent choose to ${computerChoice}\n`

                const choosenInning = colorMaps[computerChoice] === "bat" ? "batting" : "balling"
                setInning(choosenInning)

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
            const choosenInning = colorMaps[choice] === "bat" ? "batting" : "balling"
            setInning(choosenInning)
            setIsRedirect(true)
        }
        
    }

    if (loading) return <div className="component-loading">Loading</div>

    const navigatePlay = async (details = gameDetails) => {
        if (!isRedirect) {
          return;
        }
      
        const sourceDetails =
          details && typeof details === "object" && !("nativeEvent" in details)
            ? details
            : gameDetails
      
        const baseDetails = sourceDetails?.gameDetails ?? sourceDetails ?? {}
      
        setLoading(true)
      
        try {
          const data = await createGame()
      
          const updateDetails = {
            ...baseDetails,
            inningMode: inning,
          }
      
          navigate("/game", {
            state: {
              gameDetails: updateDetails,
              gameID: data.gameID,
              cpuPlayerID: data.cpuPlayerID,
            },
          })
        } catch (error) {
          console.error("Failed to start game:", error)
        } finally {
          setLoading(false)
        }
    };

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