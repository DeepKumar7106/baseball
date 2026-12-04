import { useNavigate } from "react-router-dom"
import { useAuth } from "../context/useAuth"

export default function MainMenu() {
    const navigate = useNavigate()
    const navigateProfile = () => {
        console.log("clicked")
        navigate('\me')
    }

    const menuArray = [
        "quick game",
        "profile",
        "friends",
        "history",
        "about"
    ]
    // destructuring the useAuth
    const { user, isAuthenticated } = useAuth()
    return (
        <>
        <section className="section__main-menu">
            <div className="section__main-menu__menu-wrapper">
                <ul className="section__main-menu__menu-ul">
                    {
                        menuArray.map((item, index) => (
                            <li 
                                key={item+index}
                                className= {`menu-list-text ${item+index}`}
                            >
                                {item}
                            </li> 
                        ))
                    }
                </ul>
            </div>
            <div className="section__main-menu__profile-wrapper" onClick={navigateProfile}>
                {isAuthenticated && <div className="section__main-menu__profile">
                    <div className="section__main-menu__profile__img-wrapper"></div>
                    <p 
                        className="section__main-menu__profile__name"
                        
                    >{user.username}</p>
                </div>}
                <div className="section__main-menu__hero-wrapper">
                    <img src="/imgs/konata-hero.png" alt="konata" loading="lazy"/></div>
            </div>
        </section>
        </>
    )
}