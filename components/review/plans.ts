import type { Plan } from "./types";

/**
 * The test plan of each prototype that runs in Trail, by slug (C-38). Every
 * task is something the prototype really does, taken from its own
 * HOW_IT_WORKS.md and screens: when a prototype changes, change its plan in
 * the same commit. A task's id is saved in reviews, so a task that is
 * rewritten keeps its id only while it still asks for the same thing.
 * Projects under More projects have no plan: they don't run here.
 */
export const PLANS: Record<string, Plan> = {
  "meeting-room": {
    data: "Bookings you make are kept in this browser only, with Atrium's demo rooms. No real room is booked. \"Reset demo\" in Atrium puts everything back.",
    scenarios: [
      {
        id: "find",
        title: "Find a free time",
        goal: "See when a room is free without opening anything.",
        tasks: [
          { id: "find-day", instruction: "In the Day view, find a half hour today or on the next working day when a room is free.", expect: "Each free half hour that can still be booked shows a plus and its time. Booked and past times don't." },
          { id: "find-week", instruction: "Switch to the Week view and look at one room's week.", expect: "One room is shown from Sunday to Saturday, with the office open 08:00 to 18:00, Sunday to Thursday." },
        ],
      },
      {
        id: "book",
        title: "Book a room",
        goal: "Make a booking from a free time and get a confirmation.",
        tasks: [
          { id: "book-make", instruction: "Press a free half hour, fill in the details and send the booking.", expect: "A confirmation shows what was booked. Done shows the booking on the schedule." },
          { id: "book-limit", instruction: "Start another booking and enter more people than the room holds.", expect: "The booking is refused, and the field that needs correcting is brought into view with a message." },
        ],
      },
      {
        id: "manage",
        title: "Find and cancel a booking",
        goal: "Come back to a booking and undo it.",
        tasks: [
          { id: "manage-find", instruction: "Open My Bookings and find the booking you made.", expect: "The booking is listed with its room, day and time." },
          { id: "manage-cancel", instruction: "Cancel it.", expect: "Cancelling takes two steps. The time becomes free again, and the booking moves under \"Past & cancelled\"." },
          { id: "manage-reset", instruction: "Press Reset demo.", expect: "It asks first, then the demo goes back to how it started." },
        ],
      },
    ],
  },
  stockroom: {
    data: "Stockroom's demo data is shared by everyone signed in to this Trail. What you record there is seen by the others until someone presses \"Reset demo data\" or Trail restarts. A review never changes it by itself.",
    scenarios: [
      {
        id: "attention",
        title: "See what needs attention",
        goal: "Find out what is running out, and why, from the first screen.",
        tasks: [
          { id: "attention-review", instruction: "Read the first card, then press Review.", expect: "The list shows exactly the products that are out or running low, the most urgent first." },
          { id: "attention-product", instruction: "Open one of those products.", expect: "You see its level, how many days it should last, a suggested reorder, the last 30 days as a small chart, and its history." },
        ],
      },
      {
        id: "record",
        title: "Record a delivery",
        goal: "Change a product's stock and trust the result before saving.",
        tasks: [
          { id: "record-preview", instruction: "In a product, choose Received and enter a quantity.", expect: "A line shows the result before you save, such as \"Level 17 → 41\"." },
          { id: "record-save", instruction: "Save it.", expect: "The delivery is confirmed, the level changes, and the delivery is in the product's history." },
        ],
      },
      {
        id: "find",
        title: "Find a product",
        goal: "Get to one product among sixty, and keep the view.",
        tasks: [
          { id: "find-search", instruction: "Search for a product by part of its name or its SKU.", expect: "The list narrows to the products that match." },
          { id: "find-filter", instruction: "Filter by a status or a category, then reload the page.", expect: "The page's address remembers the choice, so the same view comes back." },
        ],
      },
    ],
  },
  nightwire: {
    data: "Nightwire's tasks are kept in this browser only. Until your first change it shows sample tasks; what you add, move or complete during a review stays in Nightwire afterwards.",
    scenarios: [
      {
        id: "add",
        title: "Add a task in one line",
        goal: "Write a task with its day, priority and project without opening a form.",
        tasks: [
          { id: "add-line", instruction: "In the quick-add field, type a task with a day, a priority and a project, such as \"Send the report tomorrow !high #work\".", expect: "What was understood shows under the field as buttons, before you add it." },
          { id: "add-confirm", instruction: "Add it.", expect: "Nightwire says what was added and for when, and the task is in the list on that day." },
        ],
      },
      {
        id: "week",
        title: "Plan the week",
        goal: "See how loaded each day is, and move work to a quieter one.",
        tasks: [
          { id: "week-day", instruction: "Press a day in the week strip.", expect: "The list shows that day's tasks, under a heading with its date." },
          { id: "week-move", instruction: "Move a task to another day: drag it onto a day with a mouse, or use the calendar button on its row.", expect: "The task moves to that day, and Undo is offered for a few seconds." },
        ],
      },
      {
        id: "finish",
        title: "Find and finish",
        goal: "Get back to something you wrote down, and tick it off.",
        tasks: [
          { id: "finish-search", instruction: "Open search and look for a task by a word in its title or notes.", expect: "Matching tasks are listed with the word marked." },
          { id: "finish-done", instruction: "Complete a task, then press Undo.", expect: "The task moves to Done, and Undo brings it back." },
        ],
      },
    ],
  },
  "nightwire-tuner": {
    data: "A look changed in Nightwire Tuner changes how Nightwire looks in this browser, until Reset. Designs you save are kept in this browser. Nightwire's tasks are never touched.",
    scenarios: [
      {
        id: "select",
        title: "Select and change a component",
        goal: "Pick something in the live preview and restyle every one of its kind.",
        tasks: [
          { id: "select-pick", instruction: "In Select, press a button in the preview (or choose it from the list of elements).", expect: "The element is outlined solid, and the others a change will reach are outlined dashed." },
          { id: "select-all", instruction: "With \"All buttons\" chosen, change the shape or the corner.", expect: "Every button in the preview changes at once." },
        ],
      },
      {
        id: "scope",
        title: "Change one element only",
        goal: "Make an exception without changing the rest, and take it back.",
        tasks: [
          { id: "scope-one", instruction: "Choose \"This one\" and change a property.", expect: "Only that element changes, and the list of elements marks it \"own\"." },
          { id: "scope-undo", instruction: "Press Undo, then Redo.", expect: "Each names the step it takes back or repeats, and the preview follows." },
        ],
      },
      {
        id: "looks",
        title: "Work with whole looks",
        goal: "Try a ready-made look, keep one of your own, and get back to the original.",
        tasks: [
          { id: "looks-preset", instruction: "Choose a preset look.", expect: "The whole design is replaced by the preset." },
          { id: "looks-save", instruction: "Save the design under a name.", expect: "It is listed among the saved designs, and can be chosen again." },
          { id: "looks-reset", instruction: "Press the Reset at the bottom of the controls.", expect: "Everything goes back to Nightwire as shipped." },
        ],
      },
    ],
  },
  "motion-tuner": {
    data: "Curves you save in Motion Tuner are kept in this browser only. Its example cards are stand-ins: tuning changes nothing in the other prototypes.",
    scenarios: [
      {
        id: "feel",
        title: "Pick how a movement should feel",
        goal: "Choose an easing by what it does, not by its name.",
        tasks: [
          { id: "feel-pick", instruction: "Choose one of the six feels, such as Settle in.", expect: "The example moves with it, and the feel's usual name follows in brackets." },
          { id: "feel-shape", instruction: "On the graph, drag a handle (on a phone, choose Curve first).", expect: "The movement replays on the new curve, and a sentence says what the curve feels like." },
        ],
      },
      {
        id: "compare",
        title: "Compare and keep a curve",
        goal: "Judge a curve beside another one, and save the one you like.",
        tasks: [
          { id: "compare-default", instruction: "Press \"Compare with the default\".", expect: "A second, dashed curve and a second object show the browser's default beside yours." },
          { id: "compare-save", instruction: "Save the curve.", expect: "It is kept under Your curves as Curve 1 (or the next number), one press to bring back." },
        ],
      },
      {
        id: "code",
        title: "Take the code",
        goal: "Leave with something that can be pasted into a project.",
        tasks: [
          { id: "code-copy", instruction: "Press Copy beside the cubic-bezier value.", expect: "It says \"Copied\", and the clipboard holds exactly the value shown." },
          { id: "code-use", instruction: "Open \"Use it\".", expect: "The easing, the duration and the complete transition line each have their own Copy, with the CSS below them." },
        ],
      },
    ],
  },
  prism: {
    data: "Prism keeps which puzzle is open and your fewest turns in this browser only. Nothing else is stored, and no one else sees it.",
    scenarios: [
      {
        id: "first",
        title: "Solve the first puzzle",
        goal: "Understand the game from the board and one line of text, without instructions.",
        tasks: [
          { id: "first-read", instruction: "Before pressing anything, read the line under the board.", expect: "It says where the beam ends now, such as \"The beam leaves the board at the bottom.\"" },
          { id: "first-solve", instruction: "Press the mirror.", expect: "The mirror turns, the beam reaches the receiver, and the line says \"Solved in 1 turn. That is the fewest possible.\" Pressing the mirror again changes nothing." },
        ],
      },
      {
        id: "keyboard",
        title: "Play without a mouse",
        goal: "Solve a puzzle with the keyboard alone.",
        tasks: [
          { id: "keyboard-next", instruction: "Press \"Next puzzle\" (on a phone, the arrow), then Tab to a mirror and press Enter or Space.", expect: "The second puzzle opens. Each mirror can be reached with Tab, shows where the focus is, and turns on Enter or Space." },
          { id: "keyboard-again", instruction: "Turn mirrors until the beam goes the wrong way, then press \"Start again\".", expect: "The line under the board names what stops the beam. Start again puts the mirrors back and the turns back to 0." },
        ],
      },
      {
        id: "progress",
        title: "Come back later",
        goal: "Leave the game and find it where it was left.",
        tasks: [
          { id: "progress-lens", instruction: "Play on to the fourth puzzle and reach the receiver without lighting the lens, if you can.", expect: "The line says the beam reaches the receiver but a lens is still dark, and the puzzle is not solved." },
          { id: "progress-keep", instruction: "Reload the page.", expect: "The same puzzle is open, solved puzzles show a tick and your fewest turns, and a puzzle after an unsolved one stays locked." },
        ],
      },
    ],
  },
};

export const hasPlan = (slug: string) => Object.hasOwn(PLANS, slug);
