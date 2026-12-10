import Avatar from "./ui/Avatar"

export default function Player({ player, side = "player", label }) {
    const isPlayer = side === "player"

    return (
        <section className={`game-player game-player--${side}`}>
            <Avatar
                name={player.name}
                size="lg"
                tone={isPlayer ? "primary" : "muted"}
                className="game-player__avatar"
            />
            <div className="game-player__info">
                <span className="game-player__label">{label ?? (isPlayer ? "you" : "opponent")}</span>
                <p className="game-player__name">{player.name}</p>
            </div>
            <h2 className="game-player__score">{player.score}</h2>
        </section>
    )
}
