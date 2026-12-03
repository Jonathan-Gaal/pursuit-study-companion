import { cohortOptions } from "../../src/config/cohortOptions";
import { fixedTranslation } from "../../src/translation/catalog";
import { useLanguage } from "./Language";

export function CohortSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (cohort: string) => void;
}) {
  const { language } = useLanguage();
  const selected = cohortOptions.some((option) => option.value === value);
  return (
    <label>
      {fixedTranslation("Cohort", language) ?? "Cohort"}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required
      >
        <option value="" disabled>
          {fixedTranslation("Choose your cohort", language) ??
            "Choose your cohort"}
        </option>
        {value && !selected && <option value={value}>{value}</option>}
        {cohortOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
