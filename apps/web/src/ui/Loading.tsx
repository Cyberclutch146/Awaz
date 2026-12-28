import { t } from "@awaz/shared";

const Block = ({ className }: { className: string }) => <div className={`rounded-card bg-raised ${className}`} />;

/** The page's own shape while it loads. In English: the language is part of what is loading. */
export const CaregiverLoading = ({ trouble }: { trouble?: string | null }) => (
  <main aria-busy="true" className="mx-auto flex max-w-[560px] flex-col gap-6 px-5 pt-14 pb-12">
    <p role="status" className="text-title font-bold">
      {trouble || t("en", "web.loading")}
    </p>
    <Block className="h-56" />
    <Block className="h-20" />
    <Block className="h-14" />
    <Block className="h-64" />
  </main>
);
