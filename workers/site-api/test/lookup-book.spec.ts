import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanTitle, firstAuthor, lookupBook, toIsbn13 } from "../src/services/lookup-book";

const COVER = "https://m.media-amazon.com/images/P/4873119030.09._SCRM_SL1500_.jpg";

const stubFetch = (routes: Record<string, () => Response>) => {
  const fetchStub = vi.fn(async (url: string) => {
    const route = routes[url];
    if (!route) throw new Error(`unexpected request: ${url}`);
    return route();
  });
  vi.stubGlobal("fetch", fetchStub);
  return fetchStub;
};

const redirectTo = (location: string) => () =>
  new Response(null, { status: 301, headers: { location } });
const image = (type: string) => () => new Response(null, { headers: { "content-type": type } });
const openBd = (summary: object | null) => () => Response.json([summary && { summary }]);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("toIsbn13", () => {
  it("accepts both ISBN lengths and rejects anything else", () => {
    expect(toIsbn13("978-4-87311-903-8")).toBe("9784873119038");
    expect(toIsbn13("4873119030")).toBe("9784873119038");
    expect(toIsbn13("490347464X")).toBe("9784903474649");
    expect(toIsbn13("9784873119039")).toBeNull();
    expect(toIsbn13("B0D5XLN9LX")).toBeNull();
  });
});

describe("openBD clean-up", () => {
  it("drops the parallel title and catalogue punctuation", () => {
    expect(cleanTitle("独習C++ = Teach Yourself C++")).toBe("独習C++");
    expect(cleanTitle("UIデザインの教科書 = UI DESIGN : マルチデバイス時代")).toBe(
      "UIデザインの教科書 マルチデバイス時代",
    );
  });

  it("keeps the first author, in reading order", () => {
    expect(firstAuthor("米倉,明男 生田,信一,1958-")).toBe("米倉 明男");
    expect(firstAuthor("甲能,直樹,1961-")).toBe("甲能 直樹");
    expect(firstAuthor("Boswell,Dustin Foucher,Trevor")).toBe("Dustin Boswell");
    expect(firstAuthor("細谷功／著")).toBe("細谷功");
    expect(firstAuthor("")).toBeNull();
  });
});

describe("lookupBook", () => {
  it("fills every field from a shared short link to a printed book", async () => {
    stubFetch({
      "https://amzn.asia/d/abc": redirectTo("https://www.amazon.co.jp/dp/4873119030?ref_=x"),
      "https://api.openbd.jp/v1/get?isbn=9784873119038": openBd({
        title: "Real World HTTP : 歴史とコードに学ぶ",
        author: "渋川,よしき",
        publisher: "オライリー・ジャパン",
        cover: "",
      }),
      [COVER]: image("image/jpeg"),
    });
    expect(await lookupBook("Real World HTTP https://amzn.asia/d/abc")).toEqual({
      title: "Real World HTTP 歴史とコードに学ぶ",
      author: "渋川 よしき",
      publisher: "オライリー・ジャパン",
      isbn: "9784873119038",
      cover_url: COVER,
      amazon_url: "https://www.amazon.co.jp/dp/4873119030",
    });
  });

  it("uses the shared title and the cover for a Kindle edition, which has no ISBN", async () => {
    const cover = "https://m.media-amazon.com/images/P/B0D5XLN9LX.09._SCRM_SL1500_.jpg";
    stubFetch({ [cover]: image("image/jpeg") });
    expect(
      await lookupBook("テスト自動化実践ガイド https://www.amazon.co.jp/xxx/dp/B0D5XLN9LX/ref=y"),
    ).toMatchObject({ title: "テスト自動化実践ガイド", isbn: null, cover_url: cover });
  });

  it("ignores Amazon's 1x1 placeholder and falls back to the openBD cover", async () => {
    stubFetch({
      "https://api.openbd.jp/v1/get?isbn=9784873119038": openBd({
        title: "本",
        cover: "https://cover.openbd.jp/9784873119038.jpg",
      }),
      [COVER]: image("image/gif"),
    });
    expect((await lookupBook("9784873119038")).cover_url).toBe(
      "https://cover.openbd.jp/9784873119038.jpg",
    );
  });

  it("still returns the Amazon URL when every lookup fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetch({});
    expect(await lookupBook("4873119030")).toMatchObject({
      title: "",
      isbn: "9784873119038",
      cover_url: null,
      amazon_url: "https://www.amazon.co.jp/dp/4873119030",
    });
  });

  it("never requests a host other than Amazon's", async () => {
    const fetchStub = stubFetch({});
    await lookupBook("本 https://example.com/dp/4873119030");
    await lookupBook("本 https://amazon.co.jp.example.com/dp/4873119030");
    expect(fetchStub).not.toHaveBeenCalled();
  });
});
