import { fileURLToPath } from "node:url";

const cookieSecure =
  process.env.NUXT_COOKIE_SECURE === undefined
    ? process.env.NODE_ENV === "production"
    : process.env.NUXT_COOKIE_SECURE === "true";

export default defineNuxtConfig({
  routeRules: {
    "/api/v1/site/branding": { headers: { "access-control-allow-origin": "*" } },
  },
  ssr: false,
  spaLoadingTemplate: fileURLToPath(new URL("./app/spa-loading-template.html", import.meta.url)),
  vue: { compilerOptions: { isCustomElement: (tag) => ["video-player", "video-neutral-skin", "ytv-video-skin", "hlsjs-video", "media-i18n"].includes(tag) } },
  devtools: { enabled: process.env.NUXT_DEVTOOLS === "true" },
  extends: ["@yueli/identity-nuxt"],
  modules: [["@yueli/traffic-nuxt", {
    origin: "https://tv.yuelili.com",
    pageViews: false,
    routes: [{ pattern: "^/(?:search|title/[^/]+/[^/]+|watch/[^/]+/[^/]+/[^/]+)?$", resource: "/" }],
  }],"@nuxt/ui", "@yueli/ui", "@yueli/nuxt-runtime"],
  yueliRuntime: {
    defaultTarget: "platform",
    targets: {
      platform: {
        path: "/",
        ssr: { cookies: [], headers: ["accept-language", "user-agent"] }
      }
    }
  },
  icon: {
    provider: "none",
    fallbackToApi: false,
    serverBundle: { collections: ["tabler"] },
    clientBundle: {
      scan: {
        globInclude: ["app/**/*.{vue,ts}", "node_modules/@yueli/**/*.{vue,js,mjs,ts}"],
        globExclude: ["test/**", "tests/**", ".*"]
      },
      sizeLimitKb: 256
    }
  },
  css: ["~/assets/css/main.css"],
  colorMode: { preference: "dark", fallback: "dark", storageKey: "ytv-color-mode" },
  vite: { resolve: { dedupe: ["vue", "vue-router"] } },
  app: {
    head: {
      link: [
        { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png?v=20261213-cinema" },
      ],
      htmlAttrs: { lang: "zh-CN" },
      meta: [
        { name: "theme-color", content: "#080f16" }
      ]
    }
  },
  fonts: {
    providers: {
      google: false,
      googleicons: false,
      bunny: false,
      fontshare: false,
      fontsource: false
    }
  },
  nitro: {
    publicAssets: process.env.YTV_DEV_FIXTURE === "true"
      ? [{ baseURL: "/demo", dir: fileURLToPath(new URL("./test/fixtures/demo", import.meta.url)) }]
      : [],
    esbuild: { options: { target: "es2022", exclude: /node_modules(?!.*(?:@yueli\+|@yueli[\\/]))/ } }
  },
  buildDir: process.env.NUXT_BUILD_DIR || ".nuxt",
  devServer: {
    host: "127.0.0.1",
    allowedHosts: process.env.NUXT_PUBLIC_YTV_BASE ? [new URL(process.env.NUXT_PUBLIC_YTV_BASE).hostname] : [],
    port: Number(process.env.NUXT_DEV_PORT || "3013")
  },
  runtimeConfig: {
    downstreamBase: process.env.NUXT_DOWNSTREAM_BASE || "http://127.0.0.1:8097",
    identityBase: process.env.NUXT_IDENTITY_BASE || "http://127.0.0.1:8081",
    cookieSecure,
    authCookieSecure: cookieSecure,
    guestCookieSecure: cookieSecure,
    guestSessionTtlSeconds: 30 * 24 * 60 * 60,
    ytvAudience: "ytv-api",
    sealSecret: process.env.NUXT_SEAL_SECRET || "dev-ytv-seal-secret-change-me-0123456789abcdef",
    public: {
      trafficSiteUrl: "",
      oidcIssuer: process.env.NUXT_PUBLIC_OIDC_ISSUER || "http://localhost:3000",
      oidcClientId: process.env.NUXT_PUBLIC_OIDC_CLIENT_ID || "ytv-main-web",
      oidcRedirectUri: process.env.NUXT_PUBLIC_OIDC_REDIRECT_URI || "http://localhost:3013/auth/callback",
      oidcPostLogoutRedirectUri: process.env.NUXT_PUBLIC_OIDC_POST_LOGOUT_REDIRECT_URI || "http://localhost:3013/",
      oidcScopes: process.env.NUXT_PUBLIC_OIDC_SCOPES || "openid profile email roles offline_access",
      accountUrl: process.env.NUXT_PUBLIC_ACCOUNT_URL || "http://localhost:3000",
      publicBase: process.env.NUXT_PUBLIC_YTV_BASE || (process.env.NODE_ENV === "production" ? "https://tv.yuelili.com" : "http://localhost:3013"),
      siteBrand: "月离TV"
    }
  }
});
