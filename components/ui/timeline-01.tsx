"use client";

import Timeline, { type TimelineItem } from "@/components/ui/timeline-01-utils/timeline";

const timelineData: TimelineItem[] = [
  {
    title: "Agency Founded",
    description:
      "Started with a mission to create meaningful digital experiences through strategy and thoughtful design.",
    date: "2022",
  },
  {
    title: "First Major Clients",
    description:
      "Partnered with ambitious businesses looking to transform their online presence and customer engagement.",
    date: "2024",
  },
  {
    title: "Global Reach",
    description:
      "Working with clients worldwide while continuing to deliver impactful and measurable digital experiences.",
    date: "2026",
  },
];

export interface TimelineBlock01Props {
  badge?: string;
  title?: string;
  description?: string;
  items?: TimelineItem[];
  headingId?: string;
  containerClassName?: string;
  coverImage?: string;
}

const TimelineBlock01 = ({
  title = "A Story Of Growth",
  description = "2022 — 2026",
  items = timelineData,
  coverImage,
}: TimelineBlock01Props) => {
  return (
    <Timeline
      items={items}
      title={title}
      subtitle={description}
      coverImage={coverImage}
    />
  );
};

export default TimelineBlock01;
