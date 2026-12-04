export default function Scoreboard() {
    return (
        <section className="section__scoreboard">
            <h2 className="section__scoreboard__heading">
                have a look at your<br />
                <span>top scores</span></h2>
            <table>
                <thead>
                    <tr>
                        <th>#</th>
                        <th>v/s Player</th>
                        <th>Score</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>1</td>
                        <td>HKthepro</td>
                        <td>99</td>
                    </tr>
                    <tr>
                        <td>2</td>
                        <td>HKthepro</td>
                        <td>99</td>
                    </tr>
                    <tr>
                        <td>3</td>
                        <td>HKthepro</td>
                        <td>99</td>
                    </tr>
                    <tr>
                        <td>4</td>
                        <td>HKthepro</td>
                        <td>99</td>
                    </tr>
                    <tr>
                        <td>5</td>
                        <td>HKthepro</td>
                        <td>99</td>
                    </tr>
                </tbody>
            </table>
        </section>
    )
}