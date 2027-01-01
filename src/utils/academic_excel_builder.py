import io
import json
from datetime import datetime
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.chart import BarChart, Reference
from openpyxl.chart.label import DataLabelList


# Palette & Shared Styles (Arial, Dark Navy Title, Blue Header, Zebra Shading)
FONT_FAMILY = "Arial"
NAVY_FILL = PatternFill(start_color="1F3864", end_color="1F3864", fill_type="solid")
HEADER_FILL = PatternFill(start_color="2F5597", end_color="2F5597", fill_type="solid")
ZEBRA_FILL = PatternFill(start_color="EEF3FA", end_color="EEF3FA", fill_type="solid")
TOTAL_FILL = PatternFill(start_color="D9E1F2", end_color="D9E1F2", fill_type="solid")

TITLE_FONT = Font(name=FONT_FAMILY, size=16, bold=True, color="FFFFFF")
SUBTITLE_FONT = Font(name=FONT_FAMILY, size=10, italic=True, color="334155")
HEADER_FONT = Font(name=FONT_FAMILY, size=10, bold=True, color="FFFFFF")
BODY_FONT = Font(name=FONT_FAMILY, size=10, bold=False, color="0F172A")
BOLD_FONT = Font(name=FONT_FAMILY, size=10, bold=True, color="0F172A")

THIN_SIDE = Side(border_style="thin", color="CBD5E1")
CELL_BORDER = Border(left=THIN_SIDE, right=THIN_SIDE, top=THIN_SIDE, bottom=THIN_SIDE)

TITLE_ALIGN = Alignment(horizontal="center", vertical="center")
HEADER_ALIGN = Alignment(horizontal="center", vertical="center", wrap_text=True)
LEFT_ALIGN = Alignment(horizontal="left", vertical="center", wrap_text=True)
CENTER_ALIGN = Alignment(horizontal="center", vertical="center", wrap_text=True)
RIGHT_ALIGN = Alignment(horizontal="right", vertical="center", wrap_text=True)


def _format_short_date(date_str):
    if not date_str:
        return ""
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%Y/%m/%d"):
        try:
            dt = datetime.strptime(str(date_str)[:10], fmt)
            return dt.strftime("%d %b").lstrip("0")
        except Exception:
            pass
    return str(date_str)[:10]


def _clean_section_name(sec_name):
    if not sec_name:
        return ""
    return str(sec_name).replace(" Division", "").replace(" division", "").strip()


def _safe_sheet_title(name, used_titles):
    invalid = set('[]:*?/\\')
    cleaned = "".join("_" if c in invalid else c for c in str(name or "Sheet")).strip()
    if not cleaned:
        cleaned = "Sheet"
    base = cleaned[:31]
    candidate = base
    idx = 2
    while candidate in used_titles:
        suffix = f" ({idx})"
        candidate = base[: 31 - len(suffix)] + suffix
        idx += 1
    used_titles.add(candidate)
    return candidate


def _style_title_row(ws, row_idx, max_col, title_text):
    ws.row_dimensions[row_idx].height = 30
    end_col = get_column_letter(max_col)
    if max_col > 1:
        ws.merge_cells(f"A{row_idx}:{end_col}{row_idx}")
    for c in range(1, max_col + 1):
        cell = ws.cell(row=row_idx, column=c)
        cell.fill = NAVY_FILL
        cell.font = TITLE_FONT
        cell.alignment = TITLE_ALIGN
    ws.cell(row=row_idx, column=1, value=title_text)


def _style_header_row(ws, row_idx, headers):
    ws.row_dimensions[row_idx].height = 28
    for c_idx, text in enumerate(headers, start=1):
        cell = ws.cell(row=row_idx, column=c_idx, value=text)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = HEADER_ALIGN
        cell.border = CELL_BORDER


def _apply_body_style(cell, row_idx, align=LEFT_ALIGN, num_format=None, bold=False, is_total=False):
    cell.font = BOLD_FONT if (bold or is_total) else BODY_FONT
    cell.alignment = align
    cell.border = CELL_BORDER
    if is_total:
        cell.fill = TOTAL_FILL
    elif row_idx % 2 == 1:
        cell.fill = ZEBRA_FILL
    if num_format:
        cell.number_format = num_format


def _make_column_chart(ws, title, cat_col, val_col, min_row, max_row, anchor, width=15, height=9.5):
    chart = BarChart()
    chart.type = "col"
    chart.style = 10
    chart.title = title
    chart.legend = None
    chart.y_axis.majorGridlines = None
    chart.x_axis.delete = False
    chart.y_axis.delete = False

    data = Reference(ws, min_col=val_col, min_row=min_row - 1, max_row=max_row)
    cats = Reference(ws, min_col=cat_col, min_row=min_row, max_row=max_row)
    chart.add_data(data, titles_from_data=True)
    chart.set_categories(cats)
    chart.dataLabels = DataLabelList()
    chart.dataLabels.showVal = True
    chart.width = width
    chart.height = height
    ws.add_chart(chart, anchor)


def _make_horizontal_bar_chart(ws, title, cat_col, val_col, header_row, min_row, max_row, anchor, student_count):
    chart = BarChart()
    chart.type = "bar"
    chart.style = 10
    chart.title = title
    chart.legend = None
    chart.x_axis.delete = False
    chart.y_axis.delete = False
    # Put highest ranked student (top row) at the top of the horizontal bar chart
    chart.x_axis.scaling.orientation = "maxMin"

    data = Reference(ws, min_col=val_col, min_row=header_row, max_row=max_row)
    cats = Reference(ws, min_col=cat_col, min_row=min_row, max_row=max_row)
    chart.add_data(data, titles_from_data=True)
    chart.set_categories(cats)
    chart.dataLabels = DataLabelList()
    chart.dataLabels.showVal = True
    chart.width = 20
    chart.height = max(12, min(28, student_count * 0.65 + 4))
    ws.add_chart(chart, anchor)


def build_academic_excel(payload_json):
    payload = json.loads(payload_json)
    report_data = payload.get("reportData") or {}
    period_title = payload.get("periodTitle") or "Academic Period"
    report_type = payload.get("reportType") or "monthly"

    wb = openpyxl.Workbook()
    # Remove default sheet after creating Dashboard
    default_ws = wb.active
    used_titles = set()

    active_summits = report_data.get("activePeriodSummits") or []
    class_reports = report_data.get("classReports") or []
    team_reports = report_data.get("teamReports") or []
    student_reports = report_data.get("studentReports") or []
    summit_breakdown = report_data.get("summitBreakdown") or []
    summary = report_data.get("summary") or {}
    period_months = report_data.get("periodMonths") or []

    # ---------------------------------------------------------
    # 1. DASHBOARD (created first; formulas reference Class sheets)
    # ---------------------------------------------------------
    ws_dash = wb.create_sheet(title=_safe_sheet_title("Dashboard", used_titles))
    ws_dash.views.sheetView[0].showGridLines = True

    # ---------------------------------------------------------
    # 2. ONE SHEET PER CLASS (Class 1, Class 2, ...)
    # ---------------------------------------------------------
    class_sheet_meta = []
    num_summits = len(active_summits)
    summit_legend_parts = [
        f"S{idx + 1} = {_format_short_date(sm.get('date') or sm.get('startDate'))}"
        for idx, sm in enumerate(active_summits)
    ]
    summit_legend = "  |  ".join(summit_legend_parts + ["Att = Attendance"])

    for cr in class_reports:
        sheet_title = _safe_sheet_title(cr.get("className") or "Class", used_titles)
        ws_cls = wb.create_sheet(title=sheet_title)
        ws_cls.views.sheetView[0].showGridLines = True

        # Columns: Rank, Student Name, CIC No, Chest No, House, (Si Events, Si Marks)...,
        # Total Marks, Max Marks, Marks %, Grade, Att %, (Si Att)...
        cls_headers = ["Rank", "Student Name", "CIC No", "Chest No", "House"]
        marks_col_indices = []
        for idx in range(num_summits):
            cls_headers.append(f"S{idx + 1} Events")
            cls_headers.append(f"S{idx + 1} Marks")
            marks_col_indices.append(len(cls_headers))

        total_marks_col = len(cls_headers) + 1
        max_marks_col = len(cls_headers) + 2
        marks_pct_col = len(cls_headers) + 3
        cls_headers.extend(["Total Marks", "Max Marks", "Marks %", "Grade", "Att %"])
        for idx in range(num_summits):
            cls_headers.append(f"S{idx + 1} Att")

        max_cls_col = len(cls_headers)
        sec_short = _clean_section_name(cr.get("sectionName"))
        _style_title_row(ws_cls, 1, max_cls_col, f"{cr.get('className', 'Class')}  •  {sec_short}  •  {period_title}")

        ws_cls.row_dimensions[2].height = 20
        sub_cell = ws_cls.cell(row=2, column=1, value=summit_legend)
        sub_cell.font = SUBTITLE_FONT
        sub_cell.alignment = LEFT_ALIGN

        _style_header_row(ws_cls, 3, cls_headers)
        ws_cls.freeze_panes = "C4"

        students = cr.get("students") or []
        first_row = 4
        last_row = first_row + len(students) - 1

        total_col_letter = get_column_letter(total_marks_col)
        max_col_letter = get_column_letter(max_marks_col)

        for s_idx, st in enumerate(students):
            r = first_row + s_idx
            ws_cls.row_dimensions[r].height = 20
            sp_by_id = {sp.get("summitId"): sp for sp in (st.get("summitPerformances") or [])}

            row_vals = [
                st.get("classRank", s_idx + 1),
                st.get("name", ""),
                st.get("cicNo", ""),
                st.get("chestNo", ""),
                st.get("teamName", ""),
            ]

            for sm in active_summits:
                sp = sp_by_id.get(sm.get("id")) or {}
                progs = sp.get("programs") or []
                if progs:
                    ev_str = "; ".join(
                        f"{p.get('programName', '')}: {float(p.get('marksObtained') or 0):.1f}/10 ({p.get('grade', '')})"
                        for p in progs
                    )
                else:
                    ev_str = "No event"
                row_vals.append(ev_str)
                row_vals.append(float(sp.get("obtainedMarks") or 0.0))

            # Total Marks formula summing Si Marks columns
            if marks_col_indices:
                sum_expr = "+".join(f"{get_column_letter(c)}{r}" for c in marks_col_indices)
                total_formula = f"={sum_expr}"
            else:
                total_formula = 0.0

            row_vals.append(total_formula)
            row_vals.append(float(st.get("totalMaxMarks") or 0))
            row_vals.append(f"=IF({max_col_letter}{r}>0,{total_col_letter}{r}/{max_col_letter}{r},0)")
            row_vals.append(st.get("overallGrade", "No Grade"))
            row_vals.append(float(st.get("overallAttendancePercentage") or 0.0) / 100.0)

            for sm in active_summits:
                sp = sp_by_id.get(sm.get("id")) or {}
                att = sp.get("attendance") or {}
                if att.get("hasMarkedAttendance"):
                    row_vals.append(float(att.get("percentage") or 0.0) / 100.0)
                else:
                    row_vals.append("-")

            for c_idx, val in enumerate(row_vals, start=1):
                cell = ws_cls.cell(row=r, column=c_idx, value=val)
                if c_idx == 1:
                    _apply_body_style(cell, r, CENTER_ALIGN, "0")
                elif c_idx in (3, 4, 5):
                    _apply_body_style(cell, r, CENTER_ALIGN)
                elif c_idx in marks_col_indices:
                    _apply_body_style(cell, r, RIGHT_ALIGN, "0.0")
                elif c_idx == total_marks_col:
                    _apply_body_style(cell, r, RIGHT_ALIGN, "0.0", bold=True)
                elif c_idx == max_marks_col:
                    _apply_body_style(cell, r, CENTER_ALIGN, "0")
                elif c_idx == marks_pct_col:
                    _apply_body_style(cell, r, RIGHT_ALIGN, "0.0%")
                elif c_idx == marks_pct_col + 1:  # Grade
                    _apply_body_style(cell, r, CENTER_ALIGN)
                elif c_idx >= marks_pct_col + 2:  # Att % & Si Att
                    fmt = "0%" if isinstance(val, (int, float)) else None
                    _apply_body_style(cell, r, CENTER_ALIGN, fmt)
                else:
                    _apply_body_style(cell, r, LEFT_ALIGN)

        if students:
            ws_cls.auto_filter.ref = f"A3:{get_column_letter(max_cls_col)}{last_row}"
            chart_anchor = f"B{last_row + 3}"
            _make_horizontal_bar_chart(
                ws_cls,
                f"{cr.get('className', 'Class')} - Student Total Marks",
                cat_col=2,
                val_col=total_marks_col,
                header_row=3,
                min_row=first_row,
                max_row=last_row,
                anchor=chart_anchor,
                student_count=len(students),
            )

        # Column widths
        ws_cls.column_dimensions["A"].width = 7
        ws_cls.column_dimensions["B"].width = 26
        ws_cls.column_dimensions["C"].width = 10
        ws_cls.column_dimensions["D"].width = 10
        ws_cls.column_dimensions["E"].width = 9
        for c_i in range(6, max_cls_col + 1):
            if c_i in [m - 1 for m in marks_col_indices]:
                ws_cls.column_dimensions[get_column_letter(c_i)].width = 30
            elif c_i in marks_col_indices or c_i in (total_marks_col, max_marks_col, marks_pct_col):
                ws_cls.column_dimensions[get_column_letter(c_i)].width = 12
            else:
                ws_cls.column_dimensions[get_column_letter(c_i)].width = 10

        class_sheet_meta.append({
            "cr": cr,
            "sheet_title": sheet_title,
            "sec_short": sec_short,
            "first_row": first_row,
            "last_row": last_row,
            "has_students": len(students) > 0,
            "total_col_letter": total_col_letter,
            "max_col_letter": max_col_letter,
        })

    # Now populate Dashboard using class_sheet_meta
    dash_headers = ["Class", "Section", "Students", "Total Marks", "Max Marks", "Marks %", "Avg / Student", "Attendance %"]
    _style_title_row(ws_dash, 1, len(dash_headers), f"MUSF Academic Report — {period_title}")
    _style_header_row(ws_dash, 3, dash_headers)
    ws_dash.freeze_panes = "A4"

    dash_first_row = 4
    for idx, meta in enumerate(class_sheet_meta):
        r = dash_first_row + idx
        ws_dash.row_dimensions[r].height = 22
        cr = meta["cr"]
        st_title = meta["sheet_title"].replace("'", "''")
        fr = meta["first_row"]
        lr = meta["last_row"]
        tc = meta["total_col_letter"]
        mc = meta["max_col_letter"]

        if meta["has_students"]:
            c_formula = f"=COUNTA('{st_title}'!B{fr}:B{lr})"
            d_formula = f"=SUM('{st_title}'!{tc}{fr}:{tc}{lr})"
            e_formula = f"=SUM('{st_title}'!{mc}{fr}:{mc}{lr})"
        else:
            c_formula = 0
            d_formula = 0.0
            e_formula = 0

        vals = [
            cr.get("className", ""),
            meta["sec_short"],
            c_formula,
            d_formula,
            e_formula,
            f"=IF(E{r}>0,D{r}/E{r},0)",
            f"=IF(C{r}>0,D{r}/C{r},0)",
            float(cr.get("attendancePercentage") or 0.0) / 100.0,
        ]
        aligns = [LEFT_ALIGN, LEFT_ALIGN, CENTER_ALIGN, RIGHT_ALIGN, RIGHT_ALIGN, RIGHT_ALIGN, RIGHT_ALIGN, CENTER_ALIGN]
        fmts = [None, None, "0", "0.0", "0", "0.0%", "0.0", "0%"]
        for c_i, val in enumerate(vals, start=1):
            cell = ws_dash.cell(row=r, column=c_i, value=val)
            _apply_body_style(cell, r, aligns[c_i - 1], fmts[c_i - 1])

    dash_last_class_row = dash_first_row + max(0, len(class_sheet_meta) - 1)
    total_row = dash_first_row + len(class_sheet_meta)
    ws_dash.row_dimensions[total_row].height = 24
    if class_sheet_meta:
        tot_vals = [
            "TOTAL",
            "",
            f"=SUM(C{dash_first_row}:C{dash_last_class_row})",
            f"=SUM(D{dash_first_row}:D{dash_last_class_row})",
            f"=SUM(E{dash_first_row}:E{dash_last_class_row})",
            f"=IF(E{total_row}>0,D{total_row}/E{total_row},0)",
            f"=IF(C{total_row}>0,D{total_row}/C{total_row},0)",
            "",
        ]
    else:
        tot_vals = ["TOTAL", "", 0, 0.0, 0, 0.0, 0.0, ""]

    tot_aligns = [LEFT_ALIGN, LEFT_ALIGN, CENTER_ALIGN, RIGHT_ALIGN, RIGHT_ALIGN, RIGHT_ALIGN, RIGHT_ALIGN, CENTER_ALIGN]
    tot_fmts = [None, None, "0", "0.0", "0", "0.0%", "0.0", None]
    for c_i, val in enumerate(tot_vals, start=1):
        cell = ws_dash.cell(row=total_row, column=c_i, value=val)
        _apply_body_style(cell, total_row, tot_aligns[c_i - 1], tot_fmts[c_i - 1], bold=True, is_total=True)

    # 4 Column Charts on Dashboard (2 per row)
    if class_sheet_meta:
        c_row_1 = total_row + 2
        c_row_2 = c_row_1 + 17
        _make_column_chart(ws_dash, "Class-wise Marks %", 1, 6, dash_first_row, dash_last_class_row, f"A{c_row_1}")
        _make_column_chart(ws_dash, "Class-wise Attendance %", 1, 8, dash_first_row, dash_last_class_row, f"F{c_row_1}")
        _make_column_chart(ws_dash, "Average Marks per Student", 1, 7, dash_first_row, dash_last_class_row, f"A{c_row_2}")
        _make_column_chart(ws_dash, "Class-wise Total Marks", 1, 4, dash_first_row, dash_last_class_row, f"F{c_row_2}")

    dash_widths = [14, 16, 11, 13, 12, 11, 14, 14]
    for i, w in enumerate(dash_widths, start=1):
        ws_dash.column_dimensions[get_column_letter(i)].width = w

    # ---------------------------------------------------------
    # 3. HOUSE STANDINGS
    # ---------------------------------------------------------
    ws_house = wb.create_sheet(title=_safe_sheet_title("House Standings", used_titles))
    ws_house.views.sheetView[0].showGridLines = True

    field_names = []
    if team_reports:
        for f_obj in (team_reports[0].get("fieldTotals") or {}).values():
            field_names.append(f_obj.get("fieldName") or "")

    house_headers = [
        "Team Rank", "House Team", "Member Count", "Total Marks", "Max Marks",
        "Marks %", "Average per Member", "Attendance %", "Top 3 Members"
    ] + [f"Field: {fn}" for fn in field_names]

    _style_title_row(ws_house, 1, len(house_headers), "House Standings")
    _style_header_row(ws_house, 3, house_headers)
    ws_house.freeze_panes = "A4"

    h_first = 4
    for idx, tr in enumerate(team_reports):
        r = h_first + idx
        ws_house.row_dimensions[r].height = 22
        top3 = "; ".join(
            f"{s.get('name', '')} ({float(s.get('totalMarksObtained') or 0):.1f} pts)"
            for s in (tr.get("top3") or [])
        )
        field_vals = []
        ft_map = tr.get("fieldTotals") or {}
        for fn in field_names:
            matched = next((v for v in ft_map.values() if (v.get("fieldName") or "") == fn), None)
            field_vals.append(float((matched or {}).get("marks") or 0.0))

        row_vals = [
            tr.get("teamRank", idx + 1),
            tr.get("teamName", ""),
            int(tr.get("memberCount") or 0),
            float(tr.get("totalMarks") or 0.0),
            float(tr.get("totalMaxMarks") or 0),
            float(tr.get("marksPercentage") or 0.0) / 100.0,
            float(tr.get("averagePerMember") or 0.0),
            float(tr.get("attendancePercentage") or 0.0) / 100.0,
            top3,
        ] + field_vals

        for c_i, val in enumerate(row_vals, start=1):
            cell = ws_house.cell(row=r, column=c_i, value=val)
            if c_i in (1, 2, 3, 5):
                _apply_body_style(cell, r, CENTER_ALIGN, "0" if isinstance(val, int) else None)
            elif c_i in (4, 7) or c_i >= 10:
                _apply_body_style(cell, r, RIGHT_ALIGN, "0.0")
            elif c_i in (6, 8):
                _apply_body_style(cell, r, RIGHT_ALIGN, "0.0%")
            else:
                _apply_body_style(cell, r, LEFT_ALIGN)

    if team_reports:
        h_last = h_first + len(team_reports) - 1
        ws_house.auto_filter.ref = f"A3:{get_column_letter(len(house_headers))}{h_last}"
        hc_row = h_last + 3
        _make_column_chart(ws_house, "House-wise Total Marks", 2, 4, h_first, h_last, f"A{hc_row}", width=14, height=8.5)
        _make_column_chart(ws_house, "House-wise Marks %", 2, 6, h_first, h_last, f"F{hc_row}", width=14, height=8.5)

    for c_i in range(1, len(house_headers) + 1):
        ws_house.column_dimensions[get_column_letter(c_i)].width = 36 if c_i == 9 else 15

    # ---------------------------------------------------------
    # 4. ALL STUDENTS RANK
    # ---------------------------------------------------------
    ws_rank = wb.create_sheet(title=_safe_sheet_title("All Students Rank", used_titles))
    ws_rank.views.sheetView[0].showGridLines = True

    rank_headers = [
        "Overall Rank", "Section Rank", "Class Rank", "Team Rank", "Student Name",
        "CIC No", "Chest No", "Class", "Section", "House Team", "Programs Count",
        "Total Marks", "Max Marks", "Marks %", "Overall Grade", "Sessions Present", "Attendance %"
    ]
    if report_type == "selected_months" and period_months:
        rank_headers.extend([f"Marks ({m})" for m in period_months])

    _style_title_row(ws_rank, 1, len(rank_headers), "All Students Rank")
    _style_header_row(ws_rank, 3, rank_headers)
    ws_rank.freeze_panes = "A4"

    r_first = 4
    for idx, st in enumerate(student_reports):
        r = r_first + idx
        ws_rank.row_dimensions[r].height = 20
        row_vals = [
            st.get("overallRank", idx + 1),
            st.get("overallSectionRank", 1),
            st.get("classRank", 1),
            st.get("teamRank", 1),
            st.get("name", ""),
            st.get("cicNo", ""),
            st.get("chestNo", ""),
            st.get("className", ""),
            _clean_section_name(st.get("sectionName")),
            st.get("teamName", ""),
            int(st.get("totalProgramsPerformed") or 0),
            float(st.get("totalMarksObtained") or 0.0),
            float(st.get("totalMaxMarks") or 0),
            float(st.get("overallMarksPercentage") or 0.0) / 100.0,
            st.get("overallGrade", "No Grade"),
            f"{st.get('totalSessionsPresent', 0)} / {st.get('totalPossibleSessions', 0)}",
            float(st.get("overallAttendancePercentage") or 0.0) / 100.0,
        ]
        if report_type == "selected_months" and period_months:
            mw = st.get("monthWiseMarks") or {}
            row_vals.extend([float(mw.get(m) or 0.0) for m in period_months])

        for c_i, val in enumerate(row_vals, start=1):
            cell = ws_rank.cell(row=r, column=c_i, value=val)
            if c_i in (1, 2, 3, 4, 6, 7, 10, 11, 13, 15, 16):
                _apply_body_style(cell, r, CENTER_ALIGN, "0" if isinstance(val, int) else None)
            elif c_i == 12 or c_i >= 18:
                _apply_body_style(cell, r, RIGHT_ALIGN, "0.0")
            elif c_i in (14, 17):
                _apply_body_style(cell, r, RIGHT_ALIGN, "0.0%")
            else:
                _apply_body_style(cell, r, LEFT_ALIGN)

    if student_reports:
        ws_rank.auto_filter.ref = f"A3:{get_column_letter(len(rank_headers))}{r_first + len(student_reports) - 1}"

    rank_widths = [12, 12, 11, 11, 26, 10, 10, 11, 14, 11, 14, 12, 11, 10, 13, 15, 13]
    for c_i in range(1, len(rank_headers) + 1):
        w = rank_widths[c_i - 1] if c_i <= len(rank_widths) else 14
        ws_rank.column_dimensions[get_column_letter(c_i)].width = w

    # ---------------------------------------------------------
    # 5. SUMMITS
    # ---------------------------------------------------------
    ws_sum = wb.create_sheet(title=_safe_sheet_title("Summits", used_titles))
    ws_sum.views.sheetView[0].showGridLines = True

    team_names = [tr.get("teamName") or "" for tr in team_reports]
    sum_headers = [
        "Summit Running Tag", "Summit Name", "Date", "Venue", "Status",
        "Programs Count", "Participants Count"
    ] + team_names

    _style_title_row(ws_sum, 1, len(sum_headers), "Summits")
    _style_header_row(ws_sum, 3, sum_headers)
    ws_sum.freeze_panes = "A4"

    s_first = 4
    for idx, sm in enumerate(summit_breakdown):
        r = s_first + idx
        ws_sum.row_dimensions[r].height = 20
        tt = sm.get("teamTotals") or {}
        row_vals = [
            f"Summit {sm.get('runningNumber', idx + 1)}",
            sm.get("name", ""),
            sm.get("date", ""),
            sm.get("venue", ""),
            sm.get("status", ""),
            int(sm.get("programsCount") or 0),
            int(sm.get("participantsCount") or 0),
        ] + [float(tt.get(tr.get("teamId")) or 0.0) for tr in team_reports]

        for c_i, val in enumerate(row_vals, start=1):
            cell = ws_sum.cell(row=r, column=c_i, value=val)
            if c_i in (3, 4, 5, 6, 7):
                _apply_body_style(cell, r, CENTER_ALIGN, "0" if isinstance(val, int) else None)
            elif c_i >= 8:
                _apply_body_style(cell, r, RIGHT_ALIGN, "0.0")
            else:
                _apply_body_style(cell, r, LEFT_ALIGN)

    if summit_breakdown:
        ws_sum.auto_filter.ref = f"A3:{get_column_letter(len(sum_headers))}{s_first + len(summit_breakdown) - 1}"

    sum_widths = [18, 22, 13, 16, 12, 15, 16] + [12] * len(team_names)
    for c_i, w in enumerate(sum_widths, start=1):
        ws_sum.column_dimensions[get_column_letter(c_i)].width = w

    # ---------------------------------------------------------
    # 6. PROGRAM DETAILS
    # ---------------------------------------------------------
    ws_prog = wb.create_sheet(title=_safe_sheet_title("Program Details", used_titles))
    ws_prog.views.sheetView[0].showGridLines = True

    prog_headers = [
        "Student Name", "CIC No", "Class", "Team", "Summit", "Date",
        "Program", "Field", "Score", "Grade", "Summit Attendance (S/M/E)", "Summit Attendance %"
    ]
    _style_title_row(ws_prog, 1, len(prog_headers), "Program Details")
    _style_header_row(ws_prog, 3, prog_headers)
    ws_prog.freeze_panes = "A4"

    p_row = 4
    for st in student_reports:
        for sp in (st.get("summitPerformances") or []):
            att = sp.get("attendance") or {}
            att_sme = f"{att.get('start', 'Not Marked')}/{att.get('mid', 'Not Marked')}/{att.get('end', 'Not Marked')}"
            att_pct = (
                float(att.get("percentage") or 0.0) / 100.0
                if (att.get("hasMarkedAttendance") and (att.get("sessionsPresent") or 0) > 0)
                else "-"
            )
            progs = sp.get("programs") or []
            if not progs:
                items = [("No Assigned Program", "-", "-", "-")]
            else:
                items = [
                    (p.get("programName", ""), p.get("fieldName", "-"), p.get("statusText", "-"), p.get("grade", "-"))
                    for p in progs
                ]
            for prog_name, field_name, score_txt, grade_txt in items:
                ws_prog.row_dimensions[p_row].height = 20
                row_vals = [
                    st.get("name", ""),
                    st.get("cicNo", ""),
                    st.get("className", ""),
                    st.get("teamName", ""),
                    sp.get("runningLabel", ""),
                    sp.get("summitDate", ""),
                    prog_name,
                    field_name,
                    score_txt,
                    grade_txt,
                    att_sme,
                    att_pct,
                ]
                for c_i, val in enumerate(row_vals, start=1):
                    cell = ws_prog.cell(row=p_row, column=c_i, value=val)
                    if c_i in (2, 3, 4, 6, 9, 10, 11):
                        _apply_body_style(cell, p_row, CENTER_ALIGN)
                    elif c_i == 12:
                        fmt = "0.0%" if isinstance(val, (int, float)) else None
                        _apply_body_style(cell, p_row, RIGHT_ALIGN, fmt)
                    else:
                        _apply_body_style(cell, p_row, LEFT_ALIGN)
                p_row += 1

    if p_row > 4:
        ws_prog.auto_filter.ref = f"A3:L{p_row - 1}"

    prog_widths = [26, 10, 11, 9, 24, 13, 28, 16, 14, 11, 28, 18]
    for c_i, w in enumerate(prog_widths, start=1):
        ws_prog.column_dimensions[get_column_letter(c_i)].width = w

    # ---------------------------------------------------------
    # 7. OVERVIEW (Executive Summary)
    # ---------------------------------------------------------
    ws_over = wb.create_sheet(title=_safe_sheet_title("Overview", used_titles))
    ws_over.views.sheetView[0].showGridLines = True

    _style_title_row(ws_over, 1, 2, "Overview")
    _style_header_row(ws_over, 3, ["Metric", "Value"])
    ws_over.freeze_panes = "A4"

    overview_rows = [
        ("Academic Period", period_title, None),
        ("Total Summits Held", int(summary.get("totalSummits") or 0), "0"),
        ("Total Programs Conducted", int(summary.get("totalPrograms") or 0), "0"),
        ("Total Unique Participants", int(summary.get("totalParticipants") or 0), "0"),
        ("Total Score Accrued", float(summary.get("totalMarks") or 0.0), "0.0"),
        ("Average Marks Percentage", float(summary.get("averageMarksPercentage") or 0.0) / 100.0, "0.0%"),
        ("Average Attendance Percentage", float(summary.get("averageAttendancePercentage") or 0.0) / 100.0, "0.0%"),
    ]
    for idx, (metric, val, fmt) in enumerate(overview_rows):
        r = 4 + idx
        ws_over.row_dimensions[r].height = 22
        c1 = ws_over.cell(row=r, column=1, value=metric)
        c2 = ws_over.cell(row=r, column=2, value=val)
        _apply_body_style(c1, r, LEFT_ALIGN, bold=True)
        _apply_body_style(c2, r, RIGHT_ALIGN if fmt else LEFT_ALIGN, fmt)

    ws_over.auto_filter.ref = f"A3:B{3 + len(overview_rows)}"
    ws_over.column_dimensions["A"].width = 32
    ws_over.column_dimensions["B"].width = 24

    # Remove initial empty sheet
    wb.remove(default_ws)

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
