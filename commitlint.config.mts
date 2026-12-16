const nonLatin = /(?!\p{Script=Latin})\p{Letter}/u;

const config = {
  extends: ["@commitlint/config-conventional"],
  ignores: [(message: string) => message.trim() === "initial commit"],
  plugins: [
    {
      rules: {
        "english-only": ({ header, body, footer }: CommitMessage): [boolean, string] => [
          ![header, body, footer].some((part) => nonLatin.test(part ?? "")),
          "message must be written in English",
        ],
      },
    },
  ],
  rules: {
    "english-only": [2, "always"],
    // Pull request bodies become squash commit bodies and are not hard-wrapped.
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
  },
};

type CommitMessage = {
  header?: string | null;
  body?: string | null;
  footer?: string | null;
};

export default config;
