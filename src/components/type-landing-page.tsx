import { LandingPage } from "@/components/landing-page";
import { type ResourceType } from "@/generated/prisma/client";
import { EMPTY_CATALOGUE_STATE, TYPE_LANDING_PAGES } from "@/lib/catalogue";

export function TypeLandingPage({ type }: { type: ResourceType }) {
  const page = TYPE_LANDING_PAGES[type];

  return (
    <LandingPage
      path={page.path}
      name={page.name}
      title={page.heading}
      heading={page.heading}
      subtitle={(count) =>
        `${count} ${page.name.toLowerCase()}, free and open source`
      }
      description={page.description}
      intro={page.intro}
      initialState={{ ...EMPTY_CATALOGUE_STATE, type: [type] }}
      filter={{ type }}
    />
  );
}
