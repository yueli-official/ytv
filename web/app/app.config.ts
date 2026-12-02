import { createUiPreset } from "@yueli/ui/theme";

export default defineAppConfig(createUiPreset({ primary: "amber", neutral: "slate" }, { icons: { dark: "i-tabler-moon-stars", light: "i-tabler-sun-high" } }));
