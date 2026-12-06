import type React from "react";
import { Text, View } from "nitro-ui-renderer";
import {
  type ObservableValue,
  type TypesetTimings,
  useTypstValue,
} from "nitro-ui-typst";

import { usePalette } from "hooks/usePalette";
import type { BenchmarkReport } from "types/BenchmarkReport";
import type { Summary } from "types/Summary";
import { formatMilliseconds } from "utils/formatMilliseconds";

type BenchmarkReportRowsProps = {
  report: BenchmarkReport;
  /** The editor's, whose first typeset at launch loaded Typst's library and fonts. */
  timings: ObservableValue<TypesetTimings | undefined>;
};

const formatSummary = ({ median, p95 }: Summary) =>
  `${formatMilliseconds(median)} (p95 ${formatMilliseconds(p95)})`;

const BenchmarkReportRows: React.FunctionComponent<
  BenchmarkReportRowsProps
> = ({ report, timings }) => {
  const palette = usePalette();
  const editorTimings = useTypstValue(timings);
  const rows = [
    {
      label: "First compile at launch",
      value:
        editorTimings === undefined
          ? "–"
          : formatMilliseconds(editorTimings.first.compileMilliseconds),
    },
    {
      label: "First compile, new document",
      value: formatMilliseconds(report.firstCompile),
    },
    { label: "Compile per keystroke", value: formatSummary(report.compile) },
    { label: "Draw per keystroke", value: formatSummary(report.render) },
    { label: "Keystroke to page", value: formatSummary(report.roundTrip) },
    { label: "PDF export", value: formatSummary(report.pdf) },
    {
      label: "PDF size",
      value: `${Math.round(report.pdfBytes / 1024).toString()} KB`,
    },
  ];

  return (
    <View layout={{ gap: 10 }}>
      <Text fontSize={18} fontWeight="bold" color={palette.INK}>
        {`Benchmark: ${report.keystrokes.toString()} keystrokes`}
      </Text>
      {rows.map(({ label, value }) => (
        <View
          key={label}
          layout={{
            flexDirection: "row",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <Text fontSize={14} color={palette.INK_SOFT}>
            {label}
          </Text>
          <Text fontSize={14} fontWeight="semibold" color={palette.INK}>
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
};

export default BenchmarkReportRows;
