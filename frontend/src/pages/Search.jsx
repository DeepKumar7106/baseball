import { useState } from "react"

export default function Search() {
    const [ isSearching, setIsSearching ] = useState(false)

    const searchPlayer = async (e) => {
        e.preventDefault()
        
        try {
            const formData = new FormData(e.target)
            const inputTag = formData.get('inputTag').toString().toLowerCase()
            
            const response = await fetch(`http://localhost:5000/api/player/search?inputTag=${encodeURIComponent(inputTag)}`, {
                method: "GET",
                headers : {
                    "Content-Type" : "application/json",
                },
            })

            const data = await response.json()

            if (!response.ok) {
                console.log("Player not found!")
                throw new Error(data.error || "Search failed")
            }

            console.log("Player found!")
        } catch (error) {
            console.error(error)
        }
            
    }

    return (
        <>
            <main className="seach-main">
                {  
                    !isSearching ? (
                    <form 
                        className="search-form"
                        onSubmit={searchPlayer}    
                    >
                        <label htmlFor="search-tag">Enter the player tag</label>
                        <input type="text" name="inputTag" id="search-tag" placeholder="Eg: #QQQ9Q91U"/>
                    </form>) : 
                    (<div className="search-searching-container">
                        <img src="" alt="" />
                        <h2>Searching for the player</h2>
                    </div>)
                }
            </main>
        </>
    )
}