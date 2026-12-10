import { useAuth } from "../context/useAuth"
import { API_URL } from "../scripts/config"
import { useProfanityChecker } from "glin-profanity/react"
import { useState } from "react"
import { useNavigate } from "react-router-dom"

export default function Auth() {
    const [isLogin, setIsLogin] = useState(true)
    const [passwordMismatch, setPasswordMismatch] = useState(false)
    const { result, checkText} = useProfanityChecker({detectLeetspeak: true})
    const [message, setMessage] = useState("")
    const { login } = useAuth()

    const navigate = useNavigate()

    // login function
    const handleLogin = async (e) => {
        e.preventDefault()
        try {
            const formData = new FormData(e.target) 
            const formValues = Object.fromEntries(formData.entries())
            const { username, password } = formValues

            if (!username || !password) {
                return
            }

            const response = await fetch(`${API_URL}/api/auth/login`, {
                method: "POST",
                headers: {
                    "Content-Type" : "application/json",
                },
                body: JSON.stringify({ username, password }),
            })

            // response from the server
            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.error || "Registration failed.");
            }
            
            // log the user in 
            login(data.token, data.user)
            
            setMessage(data.message)
            
            navigate('/')
        } catch (error) {
            setMessage(error.message)
            console.log(`Error during login: ${error}`)
        }
    }
    
    // register function
    const handleRegister = async (e) => {
        e.preventDefault(); 
        
        try {
            const formData = new FormData(e.target); 
            const formValues = Object.fromEntries(formData.entries()); 
            const {username, password, confirmPassword, email} = formValues
            
            // validating both pw are same
            const isMismatch = password !== confirmPassword
            setPasswordMismatch(isMismatch)
            
            if (result?.containsProfanity || isMismatch) return
            
            // if the username is valid and pw are confirmed, send data to backend
            
            // define the packet (address and msg)
            const response = await fetch(`${API_URL}/api/auth/register`, {
                method: "POST",
                headers: {
                    "Content-Type" : "application/json",
                },
                body: JSON.stringify({ username, password, email }),
            })

            // response from the server
            const data = await response.json()
            if (!response.ok) {
                throw new Error(data.error || "Registration failed.");
            }
            
            setMessage(data.message)
            setIsLogin(true)
            
        } catch (error) {
            setMessage(error.message)
            console.error("An error occurred during processing:", error);
        }
    }
    
    const switchToLogin = () => {
        setMessage("")
        setIsLogin(true)
    }
    const switchToRegister = () => {
        setMessage("")
        setIsLogin(false)
    }


    return (
        <>
            <main className="form-main">
                {message && <p
                    onClick={() => {setMessage("")}}
                    className="form-main__message"
                >{typeof message === "object" ? message.message : message}<span aria-hidden="true"></span></p>}
                <form 
                    onSubmit={isLogin ? handleLogin : handleRegister}
                    method="post" 
                    className="auth-form"
                >
                    <h2 className="auth-form__header">{isLogin ? "Login" : "Register"}</h2>
                    <p className="auth-form__redirect">
                        {isLogin ? "New player?" : "Already have an account?"}    
                        <span onClick={isLogin? switchToRegister : switchToLogin}>

                            {isLogin ? " Create a new account" : " Login"}    
                        </span>
                    </p>
                    <div className="auth-form__nav-wrapper">
                        <span 
                            onClick={!isLogin ? switchToLogin : undefined} 
                            className={isLogin ? "form-span-active" : ""}
                        >login</span>
                        <span 
                            onClick={isLogin ? switchToRegister : undefined}
                            className={!isLogin ? "form-span-active" : ""}
                        >register</span>
                    </div>

                    <input 
                        type="text" 
                        id="registerInputTextUsername" 
                        name="username" aria-label="Username" 
                        required 
                        placeholder="Username" 
                        maxLength={32}
                        onChange={(e) => {checkText(e.target.value)}}
                    />
                    {(!isLogin && result?.containsProfanity) && <span className="form-client-errors">Use an appropriate username</span>}
                    <input 
                        type="password" 
                        id="registerInputTextPassword"  
                        name="password" aria-label="Password" 
                        required 
                        placeholder="Password" 
                        minLength={8} 
                        maxLength={32}
                    />
                    
                    {/* rendered for login */}
                    {isLogin && <p className="auth-form__redirect">Forgot password? <a href="">Click here</a></p>}
                    
                    {!isLogin && <input 
                        type="password" 
                        id="registerInputTextConfirmPassword"  
                        name="confirmPassword" aria-label="Confirm password" 
                        required 
                        placeholder="Confirm Password" 
                        minLength={8} 
                        maxLength={32}
                    />}
                    {(!isLogin && passwordMismatch) && <span className="form-client-errors">Passwords do not match</span>}
                    
                    {!isLogin && <input 
                        type="email" 
                        id="registerInputTextEmail" 
                        name="email" aria-label="Email" 
                        required 
                        placeholder="E-mail"
                    />}
                    
                    {/* rendered for register only */}
                    {!isLogin && <div id="registerCheckboxWrapper">
                        <label htmlFor="registerInputTextTC">Terms and Conditions apply</label>
                        <input type="checkbox" id="registerInputTextTC" name="terms" required/>
                    </div>}

                    {/* submit button value depends on the isLogin state*/}
                    <input type="submit" value={isLogin ? "Login" : "Register"} />
                </form>
            </main>
        </>
    )
}