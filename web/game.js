const TEXT = {
    chooseWords: "Valitse yhteen kuuluvat sanat",
    addOneMoreWordMessage: "Lisää vielä yksi sana.",
    extraWordInGroupMessage: "Joukossa ylimääräinen sana.",
    checkResultIncorrect: "Väärin.",
    alreadyTried: "Yritit tätä jo!",
    gameOverMessage: "Peli päättyi.",
    winTitles: ["Täydellinen suoritus!", "Upeasti pelattu!", "Mahtavaa!", "Läpi meni!"]
}

const boardEl = document.getElementById("board")
const statusEl = document.getElementById("status")
const messageEl = document.getElementById("message")
const gameEl = document.getElementById("game")
const controlsEl = document.getElementById("controls")
const hintBtn = document.getElementById("hint")
const hintCountEl = document.getElementById("hint-count")
const resetBtn = document.getElementById("reset")
const checkBtn = document.getElementById("check")
const dotsEl = document.getElementById("mistake-dots")

let state = null

function wordDisplay(raw) {
    return raw.replace(/-+/g, (match) => "\u00AD" + "-".repeat(match.length - 1)).replace(/_/g, " ").toUpperCase()
}

function wordPlain(raw) {
    return raw.replace(/-+/g, (match) => "-".repeat(match.length - 1)).replace(/_/g, " ").toLowerCase()
}

function today() {
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat("en-CA", {
            timeZone: "Europe/Helsinki",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        })
            .formatToParts(new Date())
            .map((part) => [part.type, part.value])
    )

    return `${parts.year}-${parts.month}-${parts.day}`
}

function requestedDate() {
    const value = new URLSearchParams(window.location.search).get("date")

    return /^\d{4}-\d{2}-\d{2}$/.test(value || "") ? value : today()
}

function setup(data) {
    if (!data || !Array.isArray(data.words) || !Array.isArray(data.rows) || data.rows.length !== 5) {
        throw new Error("Invalid puzzle data")
    }

    const sizes = [1, 2, 3, 4, 5]
    const topWord = data.rows[0].words && data.rows[0].words[0]
    const groups = new Map()
    const groupOf = new Map()

    if (!topWord) {
        throw new Error("Missing top word")
    }

    groupOf.set(topWord, 1)

    for (const row of data.rows.slice(1)) {
        if (!row.words || !Array.isArray(row.words)) {
            throw new Error("Missing group words")
        }

        const size = row.words.length

        if (!sizes.includes(size) || size < 2) {
            throw new Error("Invalid group size")
        }

        groups.set(size, {
            title: row.title || "",
            words: row.words.slice()
        })

        for (const word of row.words) {
            groupOf.set(word, size)
        }
    }

    if (groups.size !== 4 || data.words.length !== 15) {
        throw new Error("Invalid pyramid")
    }

    const words = data.words.map((raw, id) => ({
        id,
        raw,
        group: groupOf.get(raw)
    }))

    if (words.some((word) => !word.group)) {
        throw new Error("Unknown word in puzzle")
    }

    const grid = []
    let offset = 0

    for (const size of sizes) {
        grid.push(words.slice(offset, offset + size))
        offset += size
    }

    state = {
        data,
        words,
        groups,
        grid,
        byId: new Map(words.map((word) => [word.id, word])),
        solved: [null, null, null, null, null],
        selected: [],
        mistakes: 0,
        hintsLeft: 3,
        hintedGroups: new Set(),
        hintIds: [],
        tried: [],
        checkBlocked: false,
        outcome: null,
        status: TEXT.chooseWords
    }
}

function syncGridAfterSolve(size) {
    const unsolved = []

    for (let row = 0; row < 5; row++) {
        if (state.solved[row] === null) {
            unsolved.push(...state.grid[row])
        }
    }

    const members = unsolved.filter((word) => word.group === size)
    const others = unsolved.filter((word) => word.group !== size)
    const targetRow = size - 1
    const group = state.groups.get(size)

    state.solved[targetRow] = {
        title: group ? group.title : "",
        words: members.map((word) => wordPlain(word.raw))
    }
    state.grid[targetRow] = members

    let offset = 0

    for (let row = 0; row < 5; row++) {
        if (row === targetRow || state.solved[row] !== null) {
            continue
        }

        state.grid[row] = others.slice(offset, offset + row + 1)
        offset += row + 1
    }

    pinHints()
}

function pinHints() {
    for (const id of state.hintIds) {
        const word = state.byId.get(id)
        const targetRow = word.group - 1

        if (state.solved[targetRow] !== null) {
            continue
        }

        let sourceRow = -1
        let sourceCol = -1

        for (let row = 0; row < 5 && sourceRow === -1; row++) {
            if (state.solved[row] !== null) {
                continue
            }

            const col = state.grid[row].findIndex((item) => item.id === id)

            if (col !== -1) {
                sourceRow = row
                sourceCol = col
            }
        }

        if (sourceRow === -1 || sourceRow === targetRow && sourceCol === 0) {
            continue
        }

        const targetWord = state.grid[targetRow][0]

        state.grid[targetRow][0] = word
        state.grid[sourceRow][sourceCol] = targetWord
    }
}

function revealAll() {
    state.solved[0] = {
        title: "",
        words: [wordPlain(state.data.rows[0].words[0])]
    }

    for (let size = 2; size <= 5; size++) {
        if (state.solved[size - 1] === null) {
            const group = state.groups.get(size)

            state.solved[size - 1] = {
                title: group.title,
                words: group.words.map((word) => wordPlain(word))
            }
        }
    }
}

function toggleWord(id) {
    if (!state || state.outcome) {
        return
    }

    const index = state.selected.indexOf(id)

    if (index !== -1) {
        state.selected.splice(index, 1)
    } else if (state.selected.length < 5) {
        state.selected.push(id)
    } else {
        return
    }

    state.checkBlocked = false
    render()
}

function useHint() {
    if (!state || state.outcome || state.hintsLeft <= 0) {
        return
    }

    let size = null

    for (const candidate of [5, 4, 3]) {
        if (state.solved[candidate - 1] === null && !state.hintedGroups.has(candidate)) {
            size = candidate
            break
        }
    }

    if (size === null) {
        return
    }

    const flat = []

    for (let row = 0; row < 5; row++) {
        if (state.solved[row] === null) {
            flat.push(...state.grid[row])
        }
    }

    const word = flat.find((item) => item.group === size)

    if (!word) {
        return
    }

    let sourceRow = -1
    let sourceCol = -1

    for (let row = 0; row < 5 && sourceRow === -1; row++) {
        if (state.solved[row] !== null) {
            continue
        }

        const col = state.grid[row].findIndex((item) => item.id === word.id)

        if (col !== -1) {
            sourceRow = row
            sourceCol = col
        }
    }

    const targetRow = size - 1

    if (sourceRow !== -1) {
        const targetWord = state.grid[targetRow][0]

        state.grid[targetRow][0] = word
        state.grid[sourceRow][sourceCol] = targetWord
    }

    state.selected = []
    state.hintedGroups.add(size)
    state.hintIds.push(word.id)
    state.hintsLeft -= 1
    state.checkBlocked = false
    state.status = TEXT.chooseWords
    render()
}

function checkSelection() {
    if (!state || state.outcome || state.selected.length === 0 || state.checkBlocked) {
        return
    }

    const chosen = state.selected.map((id) => state.byId.get(id))
    const size = chosen.length
    const key = state.selected.slice().sort((a, b) => a - b).join(",")

    if (state.tried.includes(key)) {
        state.checkBlocked = true
        state.status = TEXT.alreadyTried
        render()

        return
    }

    if (chosen.every((word) => word.group === size)) {
        if (size >= 3 && !state.hintedGroups.has(size) && state.hintsLeft > 0) {
            state.hintsLeft -= 1
        }

        syncGridAfterSolve(size)
        state.selected = []
        state.checkBlocked = false

        if (state.solved.every((row) => row !== null)) {
            state.outcome = "won"
            state.status = TEXT.winTitles[Math.min(state.mistakes, TEXT.winTitles.length - 1)]
        } else {
            state.status = TEXT.chooseWords
        }

        render()

        return
    }

    state.tried.push(key)
    state.mistakes += 1

    if (state.mistakes >= 4) {
        state.selected = []
        state.checkBlocked = true
        state.outcome = "lost"
        state.status = TEXT.gameOverMessage
        revealAll()
    } else if (chosen.every((word) => word.group === size + 1)) {
        state.checkBlocked = true
        state.status = TEXT.addOneMoreWordMessage
    } else if (size > 1 && chosen.filter((word) => word.group === size - 1).length === size - 1) {
        state.checkBlocked = true
        state.status = TEXT.extraWordInGroupMessage
    } else {
        state.checkBlocked = true
        state.status = TEXT.checkResultIncorrect
    }

    render()
}

function resetSelection() {
    if (!state || state.outcome) {
        return
    }

    state.selected = []
    state.checkBlocked = false
    state.status = TEXT.chooseWords
    render()
}

function renderBoard() {
    boardEl.replaceChildren()

    for (let row = 0; row < 5; row++) {
        const rowEl = document.createElement("div")

        rowEl.className = "row"

        if (state.solved[row] !== null) {
            const solved = state.solved[row]
            const blockEl = document.createElement("div")

            blockEl.className = `solved row-${row + 1}`
            blockEl.style.setProperty("--n", String(row + 1))

            if (solved.title) {
                const titleEl = document.createElement("span")

                titleEl.className = "solved-title"
                titleEl.textContent = wordDisplay(solved.title)
                blockEl.append(titleEl)
            }

            const wordsEl = document.createElement("span")

            wordsEl.className = "solved-words"
            wordsEl.textContent = solved.words.join(", ")
            blockEl.append(wordsEl)
            rowEl.append(blockEl)
        } else {
            for (const word of state.grid[row]) {
                const button = document.createElement("button")
                const hintIndex = state.hintIds.indexOf(word.id)

                button.type = "button"
                button.className = "tile"
                button.dataset.id = String(word.id)
                button.disabled = state.outcome !== null
                button.setAttribute("aria-pressed", String(state.selected.includes(word.id)))
                button.textContent = wordDisplay(word.raw)

                if (hintIndex !== -1) {
                    button.classList.add(`hint-${Math.min(hintIndex + 1, 3)}`)
                }

                if (state.selected.includes(word.id)) {
                    button.classList.add(`sel-${state.selected.length}`)
                }

                rowEl.append(button)
            }
        }

        boardEl.append(rowEl)
    }
}

function renderMistakes() {
    dotsEl.replaceChildren()

    for (let index = 0; index < 4; index++) {
        const dot = document.createElement("span")

        dot.className = index < state.mistakes ? "dot used" : "dot"
        dotsEl.append(dot)
    }
}

function render() {
    renderBoard()
    renderMistakes()
    statusEl.textContent = state.status
    hintCountEl.textContent = String(state.hintsLeft)

    const hasHint = state.hintsLeft > 0 && (
        state.solved[4] === null && !state.hintedGroups.has(5) ||
        state.solved[3] === null && !state.hintedGroups.has(4) ||
        state.solved[2] === null && !state.hintedGroups.has(3)
    )

    hintBtn.disabled = state.outcome !== null || !hasHint
    resetBtn.disabled = state.outcome !== null || state.selected.length === 0
    checkBtn.disabled = state.outcome !== null || state.selected.length === 0 || state.checkBlocked
    controlsEl.hidden = state.outcome !== null
}

async function start() {
    const date = requestedDate()
    const [year, month, day] = date.split("-")

    try {
        const response = await fetch(`/data/${year}/${month}/${day}/daily.json`, { cache: "no-store" })

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`)
        }

        const data = await response.json()

        setup(data)

        messageEl.hidden = true
        gameEl.hidden = false
        render()
    } catch (error) {
        messageEl.textContent = `Peliä ei löytynyt (${date}).`
        console.error(error)
    }
}

boardEl.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-id]")

    if (button) {
        toggleWord(Number(button.dataset.id))
    }
})

hintBtn.addEventListener("click", useHint)
resetBtn.addEventListener("click", resetSelection)
checkBtn.addEventListener("click", checkSelection)

start()
