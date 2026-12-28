import type { Metadata } from "next";
import { Suspense } from "react";
import { asLocale } from "../../src/state/asLocale";
import { Lang } from "../../src/state/Lang";
import { DispatchConsole } from "../../src/ui/Dispatch";

export const metadata: Metadata = { title: "Awaz dispatch console" };

async function Content({ searchParams }: PageProps<"/dispatch">) {
  const { lang } = await searchParams;
  return (
    <Lang locale={asLocale(lang)}>
      <DispatchConsole />
    </Lang>
  );
}

export default function Page(props: PageProps<"/dispatch">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
