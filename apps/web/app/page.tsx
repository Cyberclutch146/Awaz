import { incidents, t } from "@awaz/shared";
import Link from "next/link";

// A way into the two demo pages. In use, a caregiver arrives from an SMS link and never sees this.
const link = "flex min-h-14 items-center rounded-control border-2 border-b-6 border-line bg-surface px-4 text-large font-bold";

export default function Home() {
  // On a site with a server there is no demo to show.
  const demo = !process.env.NEXT_PUBLIC_API_URL;
  return (
    <main className="mx-auto flex max-w-[560px] flex-col gap-3 p-5">
      <h1 className="text-headline font-bold">{t("en", "app.name")}</h1>
      {demo && (
        <>
          <p className="mb-3 text-secondary">{t("en", "web.demo")}</p>
          <Link className={link} href={`/i/${incidents[0].id}`}>
            {t("en", "web.page")}
          </Link>
        </>
      )}
      <Link className={link} href="/dispatch">
        {t("en", "dispatch.title")}
      </Link>
    </main>
  );
}
