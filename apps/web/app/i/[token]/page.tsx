import type { Metadata } from "next";
import { Suspense } from "react";
import { asLocale } from "../../../src/state/asLocale";
import { Lang } from "../../../src/state/Lang";
import { CaregiverPage } from "../../../src/ui/Caregiver";
import { CaregiverLoading } from "../../../src/ui/Loading";

// The link is the key to someone's emergency: it belongs in no search engine.
export const metadata: Metadata = { title: "Awaz", robots: { index: false, follow: false } };

async function Content({ params, searchParams }: PageProps<"/i/[token]">) {
  const [{ token }, { lang }] = await Promise.all([params, searchParams]);
  return (
    <Lang locale={asLocale(lang)}>
      <CaregiverPage token={token} />
    </Lang>
  );
}

export default function Page(props: PageProps<"/i/[token]">) {
  return (
    <Suspense fallback={<CaregiverLoading />}>
      <Content {...props} />
    </Suspense>
  );
}
