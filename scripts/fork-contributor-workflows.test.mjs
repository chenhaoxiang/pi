import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { parse } from "yaml";

for (const filename of ["approve-contributor.yml", "issue-gate.yml", "pr-gate.yml"]) {
	const workflow = parse(readFileSync(new URL(`../.github/workflows/${filename}`, import.meta.url), "utf8"));
	for (const [name, job] of Object.entries(workflow.jobs)) {
		test(`${filename}:${name} gates all steps to the exact community repository`, () => {
			assert.equal(job.if, "github.repository == 'earendil-works/pi'");
			for (const [repository, expected] of [
				["earendil-works/pi", true],
				["chenhaoxiang/pi", false],
				["someone/pi", false],
				["earendil-works/pi-copy", false],
			]) {
				assert.equal(runInNewContext(job.if, { github: { repository } }, { timeout: 100 }), expected, repository);
			}
		});
	}
}

test("preview packages gates publish and cleanup jobs to the community repository", () => {
	const workflow = parse(readFileSync(new URL("../.github/workflows/preview-packages.yml", import.meta.url), "utf8"));
	for (const jobName of ["publish", "cleanup"]) {
		const condition = workflow.jobs[jobName].if;
		assert.equal(typeof condition, "string", `${jobName} should define an if guard`);
		assert.ok(condition.includes("github.repository == 'earendil-works/pi'"), `${jobName} must gate to earendil-works/pi`);
	}
});

test("pi-roam CI and release jobs gate to the community repository", () => {
	const gated = [
		["ci.yml", ["pi-roam-checks", "pi-roam-tests", "pi-roam-register-floor"]],
		["pi-roam-tests.yml", ["test"]],
		["pi-roam-mac-release.yml", ["plan"]],
		["pi-roam-windows-release.yml", ["plan"]],
		["pi-roam-release.yml", ["daemons", "release"]],
	];
	for (const [filename, jobNames] of gated) {
		const workflow = parse(readFileSync(new URL(`../.github/workflows/${filename}`, import.meta.url), "utf8"));
		for (const jobName of jobNames) {
			const condition = workflow.jobs[jobName]?.if;
			assert.equal(typeof condition, "string", `${filename}:${jobName} should define an if guard`);
			assert.ok(
				condition.includes("github.repository == 'earendil-works/pi'"),
				`${filename}:${jobName} must gate to earendil-works/pi`,
			);
		}
	}
});
