function addFriend() {

}

function removeFriend() {

}

function blockFriend() {

}

function acceptFriend() {

}

function rejectFriend() {

}

async function checkFriendship(tom, jerry, signal) {
    const res = await fetch('http://localhost:5000/api/friend/check', {
        method : "POST",
        headers: { "Content-Type": "applcation/json" },
        body: JSON.stringify({ tom, jerry}),
        signal
    })

    if (!res.ok) {
        throw new Error(`Error during finding friendship, ${res.status}`)
    }

    return res.json()
}

export { addFriend, removeFriend, blockFriend, acceptFriend, rejectFriend, checkFriendship }