"""Read public aggregate CrUX p75 data. Nothing runs on visitors' devices."""
import json
import os
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

METRICS = {"largest_contentful_paint": "LCP (ms)", "interaction_to_next_paint": "INP (ms)",
           "cumulative_layout_shift": "CLS"}
ORIGINS = ("https://amirinit.github.io", "https://amirparsarabiei.ir")


def fetch_record(origin, device, key):
    endpoint = "https://chromeuxreport.googleapis.com/v1/records:queryRecord?"
    query = {"origin": origin, "formFactor": device, "metrics": list(METRICS)}
    request = Request(endpoint + urlencode({"key": key}), data=json.dumps(query).encode(),
                      headers={"Content-Type": "application/json"})
    try:
        with urlopen(request, timeout=15) as response:
            return json.load(response)["record"]
    except HTTPError as err:
        if err.code == 404:
            return None
        raise SystemExit(f"CrUX returned HTTP {err.code} for {origin} ({device})") from None
    except (TimeoutError, URLError, ValueError, KeyError):
        raise SystemExit(f"Could not read the CrUX response for {origin} ({device})") from None


def report(key):
    if not key:
        return "CrUX skipped. Set CRUX_API_KEY to query origin-level field data."
    header = ["Origin", "Device", "Window", *METRICS.values()]
    lines = ["## Chrome UX Report · p75", "", " | ".join(header), " | ".join(["---"] * len(header))]
    for origin in ORIGINS:
        for device in ("PHONE", "DESKTOP"):
            row = [origin, device]
            record = fetch_record(origin, device, key)
            if not record:
                row.extend(["Insufficient data", "—", "—", "—"])
            else:
                window = record["collectionPeriod"]
                row.append(" to ".join("{year}-{month:02d}-{day:02d}".format(**window[d])
                                       for d in ("firstDate", "lastDate")))
                for metric in METRICS:
                    row.append(str(record["metrics"].get(metric, {}).get("percentiles", {}).get("p75", "—")))
            lines.append(" | ".join(row))
    return "\n".join(lines)


if __name__ == "__main__":
    result = report(os.getenv("CRUX_API_KEY"))
    print(result)
    if os.getenv("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
            print(result, file=summary)
