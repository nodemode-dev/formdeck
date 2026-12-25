import re
import urllib.parse
from datetime import datetime, timedelta

from pptx.enum.chart import XL_LEGEND_POSITION

from .ooxml import NS, find, findall, local, xpath
from .read_style import fill_element, read_fill

PLOT_KINDS = {
    "lineChart": "line", "line3DChart": "line", "areaChart": "area", "area3DChart": "area", "pieChart": "pie",
    "pie3DChart": "pie", "ofPieChart": "pie", "doughnutChart": "doughnut", "scatterChart": "scatter",
    "bubbleChart": "scatter", "radarChart": "radar",
}
LEGEND_OF = {
    XL_LEGEND_POSITION.BOTTOM: "bottom", XL_LEGEND_POSITION.TOP: "top", XL_LEGEND_POSITION.LEFT: "left",
    XL_LEGEND_POSITION.RIGHT: "right", XL_LEGEND_POSITION.CORNER: "right",
}


def read_chart(chart_part, ctx) -> dict | None:
    try:
        chart = chart_part.chart
        plots = list(chart.plots)
    except Exception as exc:
        ctx.warn(f"chart skipped ({type(exc).__name__})")
        return None
    plots = [(plot, _plot_kind(plot._element)) for plot in plots]
    plots = [(plot, kind) for plot, kind in plots if kind]
    if not plots:
        ctx.warn("chart of an unsupported type skipped")
        return None
    with ctx.using_part(chart_part):
        data = _build_chart(chart, plots, ctx)
    link = _linked_workbook(chart_part)
    if link:
        data["link"] = {"path": link}
    return data


def _linked_workbook(chart_part) -> str | None:
    ext = find(chart_part._element, "c:externalData")
    rid = ext.get(f"{{{NS['r']}}}id") if ext is not None else None
    rel = chart_part.rels.get(rid) if rid else None
    if rel is None or not rel.is_external:
        return None
    target = rel.target_ref.split("!")[0]
    if not target.lower().startswith("file:"):
        return None
    path = urllib.parse.unquote(urllib.parse.urlparse(target).path or target[5:])
    if re.match(r"^/[A-Za-z]:[\\/]", path):
        path = path[1:]
    return path or None


def _plot_kind(plot_el) -> str | None:
    tag = local(plot_el)
    if tag in ("barChart", "bar3DChart"):
        bar_dir = find(plot_el, "c:barDir")
        return "bar" if bar_dir is not None and bar_dir.get("val") == "bar" else "column"
    return PLOT_KINDS.get(tag)


def _build_chart(chart, plots: list, ctx) -> dict:
    first_plot, first_kind = plots[0]
    kinds = {kind for _, kind in plots}
    kind = first_kind if len(kinds) == 1 else "combo"
    data = {"kind": kind, "categories": _categories(first_plot), "series": []}
    for plot, plot_kind in plots:
        for ser in plot.series:
            series = _read_series(ser, plot_kind, ctx)
            if kind == "combo":
                series["kind"] = "line" if plot_kind in ("line", "area") else "column"
            data["series"].append(series)
    if not data["categories"] and data["series"] and kind != "scatter":
        data["categories"] = [str(i + 1) for i in range(len(data["series"][0]["values"]))]
    grouping = find(first_plot._element, "c:grouping")
    group_val = grouping.get("val") if grouping is not None else ""
    data["stacked"] = group_val in ("stacked", "percentStacked")
    data["percent"] = group_val == "percentStacked"
    data["labels"] = _labels_on(first_plot._element)
    data["legend"] = LEGEND_OF.get(chart.legend.position, "right") if chart.has_legend else "none"
    title = _title(chart)
    if title:
        data["title"] = title
    hole = find(first_plot._element, "c:holeSize")
    if hole is not None:
        data["hole"] = round(int(hole.get("val", "50")) / 100, 2)
    _read_axes(chart, data, ctx)
    return data


def _categories(plot) -> list:
    try:
        labels = list(plot.categories)
    except Exception:
        return []
    code = find(plot._element, "c:ser/c:cat/c:numRef/c:numCache/c:formatCode")
    if code is None:
        return [_label(v) for v in labels]
    flag = xpath(plot._element, "ancestor::c:chartSpace/c:date1904")
    epoch = datetime(1904, 1, 1) if flag and flag[0].get("val", "1") in ("1", "true") else datetime(1899, 12, 30)
    return [_number_label(v, code.text or "", epoch) for v in labels]


def _number_label(value, code: str, epoch: datetime) -> str:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return _label(value)
    plain = re.sub(r'\[[^\]]*\]|\\', "", code.split(";")[0])
    bare = re.sub(r'"[^"]*"', "", plain).lower()
    if not re.search(r"[ymd]", bare) or re.search(r"[hs#0]", bare) or not 0 <= number < 2958466:
        return _label(number)
    day = epoch + timedelta(days=int(number))
    words = {"yyyy": f"{day.year}", "yy": f"{day.year % 100:02d}", "mmmm": day.strftime("%B"), "mmm": day.strftime("%b"),
             "mm": f"{day.month:02d}", "m": f"{day.month}", "dddd": day.strftime("%A"), "ddd": day.strftime("%a"), "dd": f"{day.day:02d}", "d": f"{day.day}"}
    parts = re.findall(r'"[^"]*"|yyyy|yy|mmmm|mmm|mm|m|dddd|ddd|dd|d|.', plain, re.IGNORECASE)
    return "".join(p[1:-1] if p.startswith('"') and len(p) > 1 else words.get(p.lower(), p) for p in parts)


def _label(value) -> str:
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return "" if value is None else str(value)


def _num_cache(el) -> list:
    points = {}
    for pt in findall(el, ".//c:pt"):
        v = find(pt, "c:v")
        try:
            points[int(pt.get("idx", "0"))] = float(v.text) if v is not None and v.text else None
        except ValueError:
            points[int(pt.get("idx", "0"))] = None
    count_el = find(el, ".//c:ptCount")
    count = int(count_el.get("val", "0")) if count_el is not None else (max(points) + 1 if points else 0)
    return [points.get(i) for i in range(count)]


def _tidy(value) -> float:
    number = float(f"{float(value):.12g}")
    return int(number) if number.is_integer() and abs(number) < 1e15 else number


def _read_series(ser, plot_kind: str, ctx) -> dict:
    name = ""
    try:
        name = ser.name or ""
    except Exception:
        pass
    ser_el = ser._element
    if plot_kind == "scatter":
        xs, ys = _num_cache(find(ser_el, "c:xVal")), _num_cache(find(ser_el, "c:yVal"))
        if not xs:
            xs = [float(i + 1) for i in range(len(ys))]
        values = [[_tidy(x), _tidy(y)] for x, y in zip(xs, ys) if x is not None and y is not None]
    else:
        try:
            values = [None if v is None else _tidy(v) for v in ser.values]
        except Exception:
            values = [None if v is None else _tidy(v) for v in _num_cache(find(ser_el, "c:val"))]
    series = {"name": name, "values": values, "color": _series_color(ser_el, plot_kind, ctx)}
    points = _point_colors(ser_el, plot_kind, len(values), ctx)
    if points:
        series["pointColors"] = points
    return series


def _point_colors(ser_el, plot_kind: str, count: int, ctx) -> list:
    places = {}
    if plot_kind == "scatter":
        xs, ys = _num_cache(find(ser_el, "c:xVal")), _num_cache(find(ser_el, "c:yVal"))
        xs = xs or [float(i + 1) for i in range(len(ys))]
        kept = [i for i, (x, y) in enumerate(zip(xs, ys)) if x is not None and y is not None]
        places = {index: n for n, index in enumerate(kept)}
    colors: list = [None] * count
    for point in findall(ser_el, "c:dPt"):
        idx = find(point, "c:idx")
        try:
            index = int(idx.get("val", ""))
        except (AttributeError, ValueError):
            continue
        if plot_kind == "scatter":
            index = places.get(index, -1)
        if not 0 <= index < count:
            continue
        if plot_kind in ("line", "scatter", "radar"):
            sources = [find(point, "c:marker/c:spPr"), find(find(point, "c:spPr"), "a:ln")]
        else:
            sources = [find(point, "c:spPr")]
        element = next((f for f in (fill_element(s) for s in sources if s is not None) if f is not None), None)
        if element is None:
            continue
        fill = read_fill(element, ctx) or {}
        if fill.get("type") == "solid" and fill.get("color") is not None:
            colors[index] = fill["color"]
        elif fill.get("type") == "none":
            colors[index] = "#00000000"
        else:
            ctx.warn("Gradient or pattern fills on single chart points were not kept.")
    while colors and colors[-1] is None:
        colors.pop()
    return colors


def _series_color(ser_el, plot_kind: str, ctx):
    sp_pr = find(ser_el, "c:spPr")
    if sp_pr is None:
        return None
    if plot_kind in ("line", "scatter", "radar"):
        fill = read_fill(fill_element(find(sp_pr, "a:ln")), ctx)
    else:
        fill = read_fill(fill_element(sp_pr), ctx)
    return fill["color"] if fill and fill.get("type") == "solid" else None


def _labels_on(plot_el) -> bool:
    for flag in xpath(plot_el, ".//c:dLbls/c:showVal | .//c:dLbls/c:showPercent"):
        if flag.get("val", "1") in ("1", "true"):
            return True
    return False


def _title(chart) -> str:
    try:
        if chart.has_title and chart.chart_title.has_text_frame:
            return chart.chart_title.text_frame.text
    except Exception:
        return ""
    return ""


def _axis_look(axis_el, ctx) -> dict:
    look = {}
    gone = find(axis_el, "c:delete")
    if gone is not None and gone.get("val", "1") in ("1", "true"):
        return {"line": False, "labels": False}
    ln = find(find(axis_el, "c:spPr"), "a:ln")
    if ln is not None:
        fill = read_fill(fill_element(ln), ctx)
        if fill and fill.get("type") == "none":
            look["line"] = False
        else:
            line = {}
            if fill and fill.get("type") == "solid" and fill.get("color") is not None:
                line["color"] = fill["color"]
            try:
                width = int(ln.get("w", ""))
            except ValueError:
                width = None
            if width is not None and width >= 0:
                line["width"] = round(width / 12700, 3)
            if line:
                look["line"] = line
    pos = find(axis_el, "c:tickLblPos")
    if pos is not None and pos.get("val") == "none":
        look["labels"] = False
    return look


def _read_axes(chart, data: dict, ctx) -> None:
    axes = {}
    try:
        value_axis = chart.value_axis
    except Exception:
        value_axis = None
    if value_axis is not None:
        y = {"min": value_axis.minimum_scale, "max": value_axis.maximum_scale}
        try:
            if not value_axis.tick_labels.number_format_is_linked:
                y["format"] = value_axis.tick_labels.number_format
        except Exception:
            pass
        title = _axis_title(value_axis)
        if title:
            y["title"] = title
        y.update(_axis_look(value_axis._element, ctx))
        axes["y"] = y
        data["gridlines"] = bool(value_axis.has_major_gridlines)
    try:
        x = _axis_look(chart.category_axis._element, ctx)
        title = _axis_title(chart.category_axis)
        if title:
            x["title"] = title
        if x:
            axes["x"] = x
    except Exception:
        pass
    if axes:
        data["axes"] = axes


def _axis_title(axis) -> str:
    try:
        if axis.has_title and axis.axis_title.has_text_frame:
            return axis.axis_title.text_frame.text
    except Exception:
        return ""
    return ""
