import { t } from "./language";
import React, { useState } from "react";
import {
  Router,
  WifiOff,
  EthernetPort,
  Cable,
  PlugZap,
  Fan,
  LampDesk,
  Power,
  Droplets,
  ShowerHead,
  Bath,
  Toilet,
  BedSingle,
  Armchair,
  DoorOpen,
  Hammer,
  BrushCleaning,
  PaintRoller,
  Trash2,
  Sparkles,
  Drill,
  KeyRound,
  LockKeyhole,
  Blinds,
  HardHat,
  ArrowDownRight,
} from "lucide-react";

export const services = [
  {
    name: "Wi-Fi",
    Icon: Router,
    examples: [
      [WifiOff, "Signal drops"],
      [EthernetPort, "Damaged ports"],
      [Cable, "Loose cables"],
    ],
  },
  {
    name: "Electricity",
    Icon: PlugZap,
    examples: [
      [Fan, "Ceiling fans"],
      [LampDesk, "Faulty lights"],
      [Power, "Switches & sockets"],
    ],
  },
  {
    name: "Plumbing",
    Icon: Droplets,
    examples: [
      [ShowerHead, "Leaking showers"],
      [Bath, "Blocked drains"],
      [Toilet, "Faulty flushes"],
    ],
  },
  {
    name: "Furniture",
    Icon: Hammer,
    examples: [
      [BedSingle, "Bed frames"],
      [Armchair, "Broken chairs"],
      [DoorOpen, "Wardrobe hinges"],
    ],
  },
  {
    name: "Cleaning",
    Icon: BrushCleaning,
    examples: [
      [Trash2, "Waste collection"],
      [Sparkles, "Shared bathrooms"],
      [PaintRoller, "Wall stains"],
    ],
  },
  {
    name: "Other",
    Icon: Drill,
    examples: [
      [KeyRound, "Lost keys"],
      [LockKeyhole, "Stuck locks"],
      [Blinds, "Damaged blinds"],
    ],
  },
];
export function Services({ student, select, selected }) {
  const [tab, set] = useState(1);
  const current = services[tab];
  const title = select
    ? student
      ? "Quick report"
      : "Filter by service"
    : "What can I report?";
  return (
    <section className={select ? "panel serviceBox" : "services"}>
      <h2>
        {t(title)}{" "}
        {select ? (
          <ArrowDownRight size={22} />
        ) : (
          <HardHat fill="#ffdd51" size={32} />
        )}
      </h2>
      <div className="tools" role="group" aria-label={title}>
        {services.map(({ Icon, name }, i) => (
          <button
            key={name}
            type="button"
            aria-label={
              select ? (student ? "Report " + name : "Filter " + name) : name
            }
            aria-pressed={
              student ? undefined : select ? selected === name : tab === i
            }
            onClick={() => (select ? select(name) : set(i))}
          >
            <span className={"type" + i}>
              <Icon size={select ? 22 : 28} strokeWidth={2.1} />
            </span>
            {t(name)}
          </button>
        ))}
      </div>
      {!select && (
        <div className="examples" key={tab} aria-live="polite">
          {current.examples.map(([Icon, text]) => (
            <div key={text}>
              <Icon size={22} />
              {text}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
