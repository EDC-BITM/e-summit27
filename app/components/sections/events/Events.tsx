const schedule = [
  {
    title: "Day 1 · 13th February 2026",
    description:
      "Inauguration by Principal Secretary, Gov of Jharkhand (5:30 PM) followed by Keynote Session (6:00 PM – 7:30 PM) at CAT Hall.",
    location: "CAT Hall",
  },
  {
    title: "Day 2 · Morning Sessions",
    description:
      "Investor’s Summit (10:00 AM – 1:00 PM, Seminar Hall 1), Maze of Markets (LH1), and Fault Lines (LH2).",
    location: "14th Feb · AM",
  },
  {
    title: "Day 2 · Afternoon & Keynote",
    description:
      "Workshop (2:00 PM – 4:00 PM, CAT Hall), Ad-venture (3:00 PM – 5:00 PM, LH2), and Keynote Session (5:30 PM – 7:00 PM, CAT Hall).",
    location: "14th Feb · PM",
  },
  {
    title: "Day 3 · Morning & Pitch",
    description:
      "B-Plan (10:00 AM – 1:00 PM, Seminar Hall 1), Reverse Shark Tank (10:00 AM – 1:00 PM, LH1), and Keynote Session (1:30 PM – 3:00 PM, CAT Hall).",
    location: "15th Feb · AM",
  },
  {
    title: "Day 3 · Finale & Closing",
    description:
      "UI/UX Arena (Classroom), Intelligent Investor (LH1), and Podcast Session + Prize Distribution + Closing Ceremony (5:30 PM – 7:00 PM).",
    location: "GP Birla / CAT",
  },
];

export default function Events() {
  return (
    <section className="sec" id="lessons" data-cam="3">
      <div className="sec-head" data-rv="fade">
        <span className="k">
          <b>03</b> — Event Schedule
        </span>
        <span className="rule" />
      </div>
      <div className="cur-head">
        <h2 className="display h-sec" data-rv="up">
          Discover the full E-Summit&apos;26 Event Schedule.
        </h2>
        <p className="body-lg" data-rv="up">
          Three days across BIT Mesra — 13th, 14th, and 15th February 2026 —
          for founders, developers, investors, and business professionals.
        </p>
      </div>
      <div className="cur" id="cur">
        {schedule.map((event, index) => (
          <div className="les" data-les={index} data-cursor key={event.title}>
            <span className="k">0{index + 1}</span>
            <h3>{event.title}</h3>
            <p>{event.description}</p>
            <span className="t">{event.location}</span>
            <i className="bar" />
          </div>
        ))}
      </div>
    </section>
  );
}
