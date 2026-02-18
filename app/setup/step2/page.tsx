'use client';

import { useEffect, useMemo, useState } from 'react';
import { StepLayout } from '@/app/components/StepLayout';
import { TagInput } from '@/app/components/TagInput';
import { DEFAULT_SETUP, loadSetup, saveSetup } from '@/app/components/setupStorage';
import type { SetupData } from '@/app/components/types';
import styles from '@/app/unicorn.module.css';

const locationOptions = [
  'US (anywhere)',
  'Korea (anywhere)',
  'Remote (anywhere)',
  'Seattle, WA',
  'San Francisco, CA',
  'New York, NY',
  'Austin, TX',
  'Boston, MA',
];
const educationOptions = ['Any', 'High School', 'Associate', 'Bachelor', 'Master', 'PhD'];
const experienceOptions = ['Any level', 'Entry Level (0-3 years)', 'Mid Level (3-5 years)', 'Senior Level (5+ years)'];
const postedWithinOptions: { value: 'any' | '24h' | '72h' | '7d' | '14d'; label: string }[] = [
  { value: 'any', label: 'Any time' },
  { value: '24h', label: 'Last 24 hours' },
  { value: '72h', label: 'Last 72 hours' },
  { value: '7d', label: 'Last 7 days' },
  { value: '14d', label: 'Last 14 days' },
];
const roleSuggestions = ['Product Manager', 'Associate Product Manager', 'APM', 'Technical Product Manager', 'Product Owner', '프로덕트 매니저'];
const companySuggestions = ['Microsoft', 'Google', 'Amazon', 'Meta', 'Naver', 'Kakao', 'Coupang'];
const skillSuggestions = ['SQL', 'Python', 'Excel', 'A/B testing', 'Analytics', 'Figma', '데이터 분석', '프로덕트 전략'];
const experienceKeywordSuggestions = ['Roadmap', 'Stakeholder', 'Launch', 'Experimentation', 'Growth', '협업', '기획', '출시'];
const excludeSuggestions = ['Senior', 'Director', 'Staff', 'Principal', 'Lead'];

export default function SetupStep2Page() {
  const [hydrated, setHydrated] = useState(false);
  const [companyKeywords, setCompanyKeywords] = useState(DEFAULT_SETUP.filter.companyKeywords);
  const [roleKeywords, setRoleKeywords] = useState(DEFAULT_SETUP.filter.roleKeywords);
  const [excludeKeywords, setExcludeKeywords] = useState(DEFAULT_SETUP.filter.excludeKeywords);
  const [locations, setLocations] = useState(DEFAULT_SETUP.filter.locations.filter((location) => locationOptions.includes(location)));
  const [customLocations, setCustomLocations] = useState<string[]>(DEFAULT_SETUP.filter.customLocations);
  const [customLocation, setCustomLocation] = useState('');
  const [educationLevels, setEducationLevels] = useState(DEFAULT_SETUP.filter.educationLevels.length ? DEFAULT_SETUP.filter.educationLevels : ['Any']);
  const [experienceLevels, setExperienceLevels] = useState(DEFAULT_SETUP.filter.experienceLevels.length ? DEFAULT_SETUP.filter.experienceLevels : ['Any level']);
  const [skills, setSkills] = useState(DEFAULT_SETUP.filter.skills);
  const [experienceKeywords, setExperienceKeywords] = useState(DEFAULT_SETUP.filter.experienceKeywords);
  const [startDate, setStartDate] = useState(DEFAULT_SETUP.filter.startDate);
  const [deadlineFrom, setDeadlineFrom] = useState(DEFAULT_SETUP.filter.deadlineFrom);
  const [deadlineTo, setDeadlineTo] = useState(DEFAULT_SETUP.filter.deadlineTo);
  const [postedFrom, setPostedFrom] = useState(DEFAULT_SETUP.filter.postedFrom);
  const [postedTo, setPostedTo] = useState(DEFAULT_SETUP.filter.postedTo);
  const [postedWithin, setPostedWithin] = useState<SetupData['filter']['postedWithin']>(DEFAULT_SETUP.filter.postedWithin ?? 'any');
  const [jdUrlKeywords, setJdUrlKeywords] = useState(DEFAULT_SETUP.filter.jdUrlKeywords);
  const allLocations = useMemo(() => [...new Set([...locations, ...customLocations])], [locations, customLocations]);

  useEffect(() => {
    const initial = loadSetup();
    const initialCustomLocations = initial.filter.customLocations?.length
      ? initial.filter.customLocations
      : initial.filter.locations.filter((location) => !locationOptions.includes(location));
    setCompanyKeywords(initial.filter.companyKeywords);
    setRoleKeywords(initial.filter.roleKeywords);
    setExcludeKeywords(initial.filter.excludeKeywords);
    setLocations(initial.filter.locations.filter((location) => locationOptions.includes(location)));
    setCustomLocations(initialCustomLocations);
    setEducationLevels(initial.filter.educationLevels.length ? initial.filter.educationLevels : ['Any']);
    setExperienceLevels(initial.filter.experienceLevels.length ? initial.filter.experienceLevels : ['Any level']);
    setSkills(initial.filter.skills);
    setExperienceKeywords(initial.filter.experienceKeywords);
    setStartDate(initial.filter.startDate);
    setDeadlineFrom(initial.filter.deadlineFrom);
    setDeadlineTo(initial.filter.deadlineTo);
    setPostedFrom(initial.filter.postedFrom);
    setPostedTo(initial.filter.postedTo);
    setPostedWithin(initial.filter.postedWithin ?? 'any');
    setJdUrlKeywords(initial.filter.jdUrlKeywords);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const current = loadSetup();

    saveSetup({
      ...current,
      filter: {
        ...current.filter,
        companyKeywords,
        roleKeywords,
        excludeKeywords,
        locations: allLocations,
        customLocations,
        educationLevels,
        experienceLevels,
        skills,
        experienceKeywords,
        startDate,
        deadlineFrom,
        deadlineTo,
        postedFrom,
        postedTo,
        postedWithin,
        jdUrlKeywords,
      },
    });
  }, [
    allLocations,
    customLocations,
    companyKeywords,
    hydrated,
    roleKeywords,
    excludeKeywords,
    educationLevels,
    experienceLevels,
    skills,
    experienceKeywords,
    startDate,
    deadlineFrom,
    deadlineTo,
    postedFrom,
    postedTo,
    postedWithin,
    jdUrlKeywords,
  ]);

  const save = () => {
    const current = loadSetup();

    saveSetup({
      ...current,
      filter: {
        ...current.filter,
        companyKeywords,
        roleKeywords,
        excludeKeywords,
        locations: allLocations,
        customLocations,
        educationLevels,
        experienceLevels,
        skills,
        experienceKeywords,
        startDate,
        deadlineFrom,
        deadlineTo,
        postedFrom,
        postedTo,
        postedWithin,
        jdUrlKeywords,
      },
    });
  };

  const toggle = (list: string[], value: string, setList: (next: string[]) => void) => {
    if (list.includes(value)) {
      setList(list.filter((item) => item !== value));
      return;
    }
    setList([...list, value]);
  };

  if (!hydrated) {
    return (
      <main className={styles.pageWrap}>
        <section className={styles.stepShell}>
          <header className={styles.stepHeader}>
            <div>🦄 Job Unicorn</div>
            <div>Step 2/4</div>
          </header>
          <div className={styles.stepBodyWrap}>
            <h1 className={styles.stepPageTitle}>🎯 Set Your Job Preferences</h1>
            <p className={styles.speechBubble}>Loading your setup...</p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <StepLayout
      step={2}
      title="🎯 Set Your Job Preferences"
      subtitle="Tell me what kind of jobs you're looking for!"
      backHref="/setup/step1"
      nextHref="/setup/step3"
      onNextClick={save}
    >
      <section className={styles.reviewBlock}>
        <h3 className={styles.reviewTitle}>Fill core filters first</h3>
        <p className={styles.reviewLine}>
          Required fields are marked clearly.
          <br />
          Optional fields can be skipped and added later.
        </p>
      </section>

      <TagInput
        label="Job Titles (Required)"
        values={roleKeywords}
        onChange={setRoleKeywords}
        placeholder="Product Manager"
        suggestions={roleSuggestions}
        helperText="Type a few letters to see suggestions."
      />

      <div className={styles.fieldGroup}>
        <label className={styles.label}>Preferred Locations (Required)</label>
        <div className={styles.checkList}>
          {locationOptions.map((location) => (
            <label key={location} className={styles.checkRow}>
              <input
                type="checkbox"
                checked={locations.includes(location)}
                onChange={() => toggle(locations, location, setLocations)}
              />
              {location}
            </label>
          ))}
        </div>
        <div className={styles.inlineForm}>
          <input
            className={styles.input}
            value={customLocation}
            onChange={(event) => setCustomLocation(event.target.value)}
            placeholder="Add custom location"
            list="custom-location-options"
          />
          <datalist id="custom-location-options">
            {['Remote', 'US (anywhere)', 'Korea (anywhere)', 'Seoul', 'Busan', 'New York', 'San Jose', 'Los Angeles'].map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => {
              const next = customLocation.trim();
              if (!next || allLocations.includes(next)) return;
              setCustomLocations([...customLocations, next]);
              setCustomLocation('');
            }}
          >
            + Add Custom Location
          </button>
        </div>
        {customLocations.length ? (
          <div className={styles.chipWrap}>
            {customLocations.map((location) => (
              <div key={location} className={styles.chip}>
                <span>{location}</span>
                <button
                  type="button"
                  className={styles.chipDelete}
                  onClick={() => setCustomLocations(customLocations.filter((item) => item !== location))}
                  aria-label={`Remove ${location}`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <div className={styles.fieldGroup}>
        <label className={styles.label}>Education Level (Required)</label>
        <div className={styles.checkList}>
          {educationOptions.map((education) => (
            <label key={education} className={styles.checkRow}>
              <input
                type="checkbox"
                checked={educationLevels.includes(education)}
                onChange={() => toggle(educationLevels, education, setEducationLevels)}
              />
              {education}
            </label>
          ))}
        </div>
      </div>

      <div className={styles.fieldGroup}>
        <label className={styles.label}>Experience Level (Required)</label>
        <div className={styles.radioRow}>
          {experienceOptions.map((experience) => (
            <label key={experience} className={styles.checkRow}>
              <input
                type="radio"
                name="experience-level"
                checked={experienceLevels[0] === experience}
                onChange={() => setExperienceLevels([experience])}
              />
              {experience}
            </label>
          ))}
        </div>
      </div>

      <section className={styles.reviewBlock}>
        <h3 className={styles.reviewTitle}>
          Advanced Optional Filters
        </h3>
        <TagInput
          label="Exclude These Keywords (Optional)"
          values={excludeKeywords}
          onChange={setExcludeKeywords}
          placeholder="Senior"
          suggestions={excludeSuggestions}
        />

        <TagInput
          label="Company Keywords (Optional)"
          values={companyKeywords}
          onChange={setCompanyKeywords}
          placeholder="Microsoft"
          suggestions={companySuggestions}
        />

        <TagInput
          label="Required Skills (Optional)"
          values={skills}
          onChange={setSkills}
          placeholder="SQL"
          suggestions={skillSuggestions}
        />
        <TagInput
          label="Experience Keywords (Optional)"
          values={experienceKeywords}
          onChange={setExperienceKeywords}
          placeholder="A/B testing"
          suggestions={experienceKeywordSuggestions}
        />
        <TagInput
          label="JD URL Keywords (Optional)"
          values={jdUrlKeywords}
          onChange={setJdUrlKeywords}
          placeholder="careers/company"
          suggestions={['careers', 'jobs', 'greenhouse', 'lever', 'myworkdayjobs', '채용']}
        />

        <div className={styles.fieldGroup}>
          <label className={styles.label}>Start Date (Optional)</label>
          <input type="date" className={styles.input} value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </div>

        <div className={styles.fieldGroup}>
          <label className={styles.label}>Deadline Range (Optional)</label>
          <div className={styles.inlineForm}>
            <input type="date" className={styles.input} value={deadlineFrom} onChange={(event) => setDeadlineFrom(event.target.value)} />
            <input type="date" className={styles.input} value={deadlineTo} onChange={(event) => setDeadlineTo(event.target.value)} />
          </div>
        </div>

        <div className={styles.fieldGroup}>
          <label className={styles.label}>Posted Date Range (Optional)</label>
          <div className={styles.inlineForm}>
            <input type="date" className={styles.input} value={postedFrom} onChange={(event) => setPostedFrom(event.target.value)} />
            <input type="date" className={styles.input} value={postedTo} onChange={(event) => setPostedTo(event.target.value)} />
          </div>
        </div>

        <div className={styles.fieldGroup}>
          <label className={styles.label}>Posted Date Recency (Optional)</label>
          <select className={styles.select} value={postedWithin} onChange={(event) => setPostedWithin(event.target.value as SetupData['filter']['postedWithin'])}>
            {postedWithinOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      <div className={styles.hintBox}>
        <strong>How this scoring works</strong>
        <br />Strong mismatch can be marked as SKIP.
        <br />Missing timeline details become MAYBE.
        <br />Good matches become MUST APPLY.
      </div>
    </StepLayout>
  );
}
