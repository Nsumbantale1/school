import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { listHref, pageWindow, readPageParams, safeLike } from "../lib/list-page";

describe("list paging", () => {
  it("reads a page and keeps an invalid page on the first page", () => {
    assert.deepEqual(readPageParams({ page: "3", q: "  sofa " }), {
      page: 3,
      all: false,
      q: "sofa",
    });
    assert.equal(readPageParams({ page: "nope" }).page, 1);
  });

  it("limits a page to 50 rows and clamps past the last page", () => {
    assert.deepEqual(pageWindow(120, 2, false), {
      page: 2,
      pages: 3,
      offset: 50,
      limit: 50,
    });
    assert.equal(pageWindow(120, 9, false).page, 3);
    assert.deepEqual(pageWindow(120, 2, true), {
      page: 1,
      pages: 1,
      offset: 0,
      limit: null,
    });
  });

  it("builds a list link and strips wildcard characters from search", () => {
    assert.equal(
      listHref("/results", { q: "gun", page: "2" }, { page: "1" }),
      "/results?q=gun&page=1",
    );
    assert.equal(safeLike("P_85%"), "P85");
  });
});
