"use client";
// Dev only: every web primitive. Follows the system's light or dark setting.
import { pictures, type PictureId } from "@awaz/shared";
import { mdiAlertCircle, mdiCheckCircle, mdiInformationOutline, mdiPhone } from "@mdi/js";
import { notFound } from "next/navigation";
import { useState } from "react";
import { Banner, Button, Card, Chip, Field, HillStill, Mono, Pictogram, RowItem, Rows, SectionTitle, StatusRow } from "../../../src/ui";

export default function Gallery() {
  const [on, setOn] = useState(true);
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <>
      <Banner icon={mdiInformationOutline}>Banner</Banner>
      <main className="mx-auto flex max-w-[960px] flex-col gap-6 p-5">
        <h1 className="text-headline font-bold">Gallery</h1>
        <div className="flex flex-wrap gap-3">
          <Button big icon={mdiPhone}>Big action</Button>
          <Button>Action</Button>
          <Button variant="neutral">Neutral</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="flex flex-wrap gap-3">
          <Chip selected={on} onClick={() => setOn(!on)}>Chip</Chip>
          <Chip selected={!on} onClick={() => setOn(!on)}>Other chip</Chip>
        </div>
        <Field id="field" label="Field" placeholder="Typed text" />
        <Card>Card, with <Mono>22.4989, 88.3185</Mono></Card>
        <section>
          <SectionTitle>Rows</SectionTitle>
          <Rows>
            <StatusRow name="Simulated 112" status="Delivered" icon={mdiCheckCircle} tone="ok" />
            <StatusRow name="Live page" status="Could not send" icon={mdiAlertCircle} tone="warn" />
            <RowItem>Plain row</RowItem>
          </Rows>
        </section>
        <div className="flex flex-wrap gap-4">
          {(Object.keys(pictures) as PictureId[]).map((name) => <Pictogram key={name} name={name} size={64} />)}
        </div>
        <HillStill />
      </main>
    </>
  );
}
