import { spawnSync } from "node:child_process";

const result = spawnSync("npx prisma db push --force-reset --skip-generate", {
    shell: true,
    stdio: "inherit",
    env: {
        ...process.env,
        DATABASE_URL: "file:./test.db",
    },
});

if (result.status !== 0) {
    process.exit(result.status ?? 1);
}
