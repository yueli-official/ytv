import { createSiteFeedbackHandler } from "@yueli/nuxt-runtime/site-feedback";

export default createSiteFeedbackHandler({
  surface: "site",
  origin: (event) => String(useRuntimeConfig(event).public.publicBase),
  session: (event) => sessionAuthHeaders(event),
});
