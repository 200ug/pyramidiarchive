const gamesEl = document.getElementById("games")
const messageEl = document.getElementById("catalog-message")

function formatDate(value) {
    const [year, month, day] = value.split("-")

    return `${day}.${month}.${year}`
}

async function list(url) {
    const response = await fetch(url, { cache: "no-store" })

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
    }

    const type = response.headers.get("content-type") || ""

    if (type.includes("json")) {
        const entries = await response.json()

        return Array.isArray(entries) ? entries : []
    }

    const doc = new DOMParser().parseFromString(await response.text(), "text/html")

    return Array.from(doc.querySelectorAll("a[href]"))
        .map((link) => {
            const href = link.getAttribute("href")

            if (!href || href === "../" || href.startsWith("?")) {
                return null
            }

            return {
                name: href,
                type: href.endsWith("/") ? "directory" : "file"
            }
        })
        .filter(Boolean)
}

function directories(entries, pattern) {
    return entries
        .filter((entry) => entry.type === "directory" && pattern.test(entry.name.replace(/\/$/, "")))
        .map((entry) => entry.name.replace(/\/$/, ""))
        .sort()
        .reverse()
}

async function findGames() {
    const result = []
    const years = directories(await list("/data/"), /^\d{4}$/)

    for (const year of years) {
        const months = directories(await list(`/data/${year}/`), /^\d{2}$/)
        const monthsOut = []

        for (const month of months) {
            const days = directories(await list(`/data/${year}/${month}/`), /^\d{2}$/)
            const found = await Promise.all(
                days.map(async (day) => {
                    try {
                        const entries = await list(`/data/${year}/${month}/${day}/`)
                        const hasGame = entries.some((entry) => entry.type === "file" && entry.name === "daily.json")

                        return hasGame ? `${year}-${month}-${day}` : null
                    } catch (error) {
                        return null
                    }
                })
            )

            const games = found.filter(Boolean).sort().reverse()

            if (games.length > 0) {
                monthsOut.push({ month, games })
            }
        }

        if (monthsOut.length > 0) {
            result.push({ year, months: monthsOut })
        }
    }

    return result
}

async function start() {
    try {
        const years = await findGames()

        if (years.length === 0) {
            messageEl.textContent = "Ei pelejä."

            return
        }

        for (const yearGroup of years) {
            const yearItem = document.createElement("li")
            const monthList = document.createElement("ul")

            yearItem.append(yearGroup.year)

            for (const monthGroup of yearGroup.months) {
                const monthItem = document.createElement("li")
                const gameList = document.createElement("ul")

                monthItem.append(monthGroup.month)

                for (const date of monthGroup.games) {
                    const gameItem = document.createElement("li")
                    const link = document.createElement("a")

                    link.href = `game.html?date=${date}`
                    link.textContent = formatDate(date)
                    gameItem.append(link)
                    gameList.append(gameItem)
                }

                monthItem.append(gameList)
                monthList.append(monthItem)
            }

            yearItem.append(monthList)
            gamesEl.append(yearItem)
        }

        messageEl.hidden = true
        gamesEl.hidden = false
    } catch (error) {
        messageEl.textContent = "Pelejä ei voitu ladata."
        console.error(error)
    }
}

start()
