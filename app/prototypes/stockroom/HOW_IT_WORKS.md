# Stockroom — How It Works

## What It Does
Stockroom keeps track of a small team's supplies: what is on the shelf, what is running out and how much to reorder. You can record deliveries, shipments, corrections and stocktakes, and add or edit products.

Everything here is **demo data**: 60 made-up products with 90 days of history. Everyone signed in shares it, so a change you make is seen by the others. It goes back to the start when someone presses **Reset demo data**, or when Trail restarts.

## A Quick Tour
- **See what needs attention.** The first card counts the products that are out or running low. Press **Review** to list exactly those, the most urgent first.
- **Open a product.** You see its level, how many days it should last, a suggested reorder, the last 30 days as a small chart, and its history.
- **Record a change.** Choose Received, Shipped, Adjusted or Counted, and enter a quantity. A line below shows the result before you save, such as "Level 17 → 41".
- **Find anything.** Search by name or SKU (a product's short code), filter by status or category, or sort. The page's address remembers your choice, so you can bookmark or share it.

## How the Figures Are Worked Out
| Figure | What it means |
|---|---|
| Level | Everything received, minus everything shipped, plus or minus corrections. Nobody types it in, so it always matches the history |
| Daily use | What was shipped or used in the last 30 days, divided by 30 |
| Days left | The level divided by the daily use |
| Out | Nothing left |
| Low | At or below the product's reorder point, or 7 days left or fewer |
| Suggested reorder | For products that are low or out: enough for 30 days, and at least twice the reorder point, minus what is there |
| Value | The level multiplied by the cost of one unit |

**Money** is in Kuwaiti dinars (KWD), always with three decimals, because a dinar has 1,000 fils. You can type 1.25 or 1.250. A comma only separates thousands: 1,200 is twelve hundred, and 0,500 is refused because it isn't clear. The prices are examples, chosen to be believable in Kuwait. They are not quotations, and were not converted from another currency.

**Dates and times** are Kuwait's, whatever your device is set to.

## Architecture
```
  Your browser
  shows the list, the product and the forms
        │                      ▲
        │ your change          │ the new figures
        ▼                      │
  Trail's server
  1. checks that you are signed in
  2. checks that the change makes sense
  3. records it, and works out the figures
        │                      ▲
        ▼                      │
  The shared demo data
  held in memory, not in a database
```

The server does the counting, so everyone sees the same figures. Your browser only searches, filters and sorts the list it was given.

## When Things Go Wrong
- **The connection drops while you save.** The page can't know whether the change arrived, and says so. Sending the same entry again is safe: it is never counted twice.
- **Someone changes the product while you count it.** Stockroom says what the level was and what it is now, and records nothing until you choose to keep your count or count again.
- **Two people edit the same product.** Neither overwrites the other without knowing. You see what changed, and decide.
- **You ship more than there is.** It is refused, with the number on hand.
- **You close a form by accident.** What you typed is kept in that browser tab, and is there when you open the form again. Signing out clears it.
- **You press Sign out while a delivery is still saving.** If the answer comes before the page has gone and the sign-out then fails, the page that comes back says "Recorded" and what the level is. If the sign-out works, nothing is kept for the next person: the delivery is in the product's history.
- **You press twice.** One press does one thing, so a double click doesn't record two deliveries.

## Error Handling
Problems are explained beside the field or button they concern, in words that say what to do next. If the list can't load, there is a **Try again** button. If your session has ended, a link takes you to sign in and back to the same place.

## Frontend
- The page works on a phone, a tablet and a wide screen. Small screens show cards, larger ones a table whose headings stay in view.
- Everything can be done with a keyboard. Each status has a word and a shape, never only a colour.
- It follows Trail's light or dark theme, and your device's setting for less motion.

## AI Usage
None.

## Key Dependencies
Stockroom needs no database, no outside service and no software of its own beyond what Trail already uses. It isn't connected to a real stock system, shop or supplier.

## Component Tree
What is on the page, from top to bottom:
```
Stockroom
├─ Demo data notice, with Reset
├─ Overview: needs attention, value, movements
├─ Search, filters, sorting and Add product
├─ The products
│  └─ One product
│     ├─ Its figures and 30-day chart
│     ├─ Record a change, or edit it
│     └─ Its history
└─ Categories: add and rename
```

## File Structure
The code has three parts, kept separate so that each can be tested alone:
- **The rules**: levels, days left, reorders, and what counts as a valid change. They don't depend on the page.
- **The page**: the list, the product panel and the forms.
- **The server's part**: checks every request and holds the demo data.

## Limits
- Products and categories can't be deleted.
- The history doesn't say who made a change, because everyone shares one sign-in.
- There is no import or export.
