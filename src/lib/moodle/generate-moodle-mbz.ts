import JSZip from "jszip";
import type {
  CalendarConfig,
  CurriculumModule,
  EvaluationItem,
  PdDraft,
  UnitOfWork,
} from "../types";
import { validateDraft } from "../validator";
import { escXml } from "../docx/xml-helpers";

interface ActivityEntry {
  cmid: number;
  instanceId: number;
  sectionId: number;
  sectionNumber: number;
  moduleName: "quiz" | "assign" | "folder";
  title: string;
  introHtml: string;
  weight: number; // % of total course grade (0 for folder)
  categoryId?: number;
  gradeItemXml?: string;
}

function getUnitEvalItems(u: UnitOfWork): EvaluationItem[] {
  if (u.isDual) {
    return [
      {
        id: `${u.id}-dual`,
        label: `Diario de seguimiento de prácticas (UT ${u.number} - DUAL)`,
        weight: u.weight,
      },
    ];
  }
  if (u.evaluationItems && u.evaluationItems.length > 0) {
    return u.evaluationItems;
  }
  const list: EvaluationItem[] = [];
  if (u.examWeight > 0)
    list.push({ id: `${u.id}-exam`, label: `Prueba objetiva UT ${u.number}`, weight: u.examWeight });
  if (u.activitiesWeight > 0)
    list.push({ id: `${u.id}-act`, label: `Actividades en el aula UT ${u.number}`, weight: u.activitiesWeight });
  if (u.notebookWeight > 0)
    list.push({ id: `${u.id}-cuad`, label: `Cuaderno de prácticas UT ${u.number}`, weight: u.notebookWeight });
  return list;
}

function nowSec(): number {
  return Math.floor(Date.now() / 1000);
}

export async function generateMoodleMbz(
  draft: PdDraft,
  curriculum: CurriculumModule,
  calendar: CalendarConfig
): Promise<Buffer> {
  const zip = new JSZip();
  const ts = nowSec();
  const validation = validateDraft(draft, curriculum, calendar);
  const levelCal = calendar.levels[draft.level];

  const courseId = 100;
  const courseContextId = 1000;
  const rootGradeCatId = 1;
  const rootGradeItemId = 1;

  // Build sections: Section 0 (General) + 1 section per UT
  const sections: {
    id: number;
    number: number;
    name: string;
    summaryHtml: string;
    cmids: number[];
    gradeCatId?: number;
    unit?: UnitOfWork;
  }[] = [];

  const generalSummary = `
    <p><strong>${escXml(curriculum.name)} (${escXml(curriculum.acronym)})</strong> · Código MEC ${escXml(curriculum.code)} · Curso ${escXml(draft.schoolYear)}</p>
    <p><strong>Calendario oficial (${escXml(levelCal.label)}):</strong> FEOE del ${escXml(levelCal.feoeRange)} (${levelCal.feoeDays} días) · Prueba de pérdida de evaluación continua: semana del ${escXml(levelCal.lossContinuousEvalWeek)}.</p>
    <p><strong>Criterios globales:</strong> ${Object.entries(validation.instrumentTotals)
      .map(([k, v]) => `${escXml(k)} (${v}%)`)
      .join(" · ")}.</p>
  `.trim();

  sections.push({
    id: 10,
    number: 0,
    name: "Presentación y Programación Didáctica",
    summaryHtml: generalSummary,
    cmids: [],
  });

  const activities: ActivityEntry[] = [];
  let nextCmid = 101;
  let nextQuizId = 1;
  let nextAssignId = 1;
  let nextFolderId = 1;
  let nextGradeCatId = 2;
  let nextGradeItemId = 2;

  const gradeCategoriesXml: string[] = [];
  const gradeItemsXml: string[] = [];

  // Root grade category (Weighted mean of grades = 10)
  gradeCategoriesXml.push(`
    <grade_category id="${rootGradeCatId}">
      <parent>$@NULL@$</parent>
      <depth>1</depth>
      <path>/${rootGradeCatId}/</path>
      <fullname>?</fullname>
      <aggregation>10</aggregation>
      <keephigh>0</keephigh>
      <droplow>0</droplow>
      <aggregateonlygraded>1</aggregateonlygraded>
      <aggregateoutcomes>0</aggregateoutcomes>
      <timecreated>${ts}</timecreated>
      <timemodified>${ts}</timemodified>
      <hidden>0</hidden>
    </grade_category>`);

  gradeItemsXml.push(`
    <grade_item id="${rootGradeItemId}">
      <categoryid>$@NULL@$</categoryid>
      <itemname>$@NULL@$</itemname>
      <itemtype>course</itemtype>
      <itemmodule>$@NULL@$</itemmodule>
      <iteminstance>${rootGradeCatId}</iteminstance>
      <itemnumber>$@NULL@$</itemnumber>
      <iteminfo>$@NULL@$</iteminfo>
      <idnumber>$@NULL@$</idnumber>
      <calculation>$@NULL@$</calculation>
      <gradetype>1</gradetype>
      <grademax>10.00000</grademax>
      <grademin>0.00000</grademin>
      <scaleid>$@NULL@$</scaleid>
      <outcomeid>$@NULL@$</outcomeid>
      <gradepass>5.00000</gradepass>
      <multfactor>1.00000</multfactor>
      <plusfactor>0.00000</plusfactor>
      <aggregationcoef>0.00000</aggregationcoef>
      <aggregationcoef2>0.00000</aggregationcoef2>
      <weightoverride>0</weightoverride>
      <sortorder>1</sortorder>
      <display>0</display>
      <decimals>$@NULL@$</decimals>
      <hidden>0</hidden>
      <locked>0</locked>
      <locktime>0</locktime>
      <needsupdate>0</needsupdate>
      <timecreated>${ts}</timecreated>
      <timemodified>${ts}</timemodified>
    </grade_item>`);

  let sortOrder = 2;

  draft.units.forEach((u, idx) => {
    const secId = 11 + idx;
    const secNum = idx + 1;
    const catId = nextGradeCatId++;
    const catItemId = nextGradeItemId++;

    const unitCes = draft.ceAssignments.filter((a) => a.unitId === u.id);
    const byRa = new Map<number, string[]>();
    for (const a of unitCes) {
      if (!byRa.has(a.raNumber)) byRa.set(a.raNumber, []);
      byRa.get(a.raNumber)!.push(a.ceLetter);
    }
    const ceHtml = Array.from(byRa.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([raNum, lets]) => `RA${raNum} (${lets.sort().join(", ")})`)
      .join(" · ");

    const secName = u.isDual
      ? `UT ${u.number} (FEOE/DUAL): ${u.title}`
      : `UT ${u.number}: ${u.title}`;

    const summaryHtml = `
      <p><strong>Evaluación:</strong> ${escXml(u.evaluation)} · <strong>Duración:</strong> ${u.hours} h · <strong>Peso en el módulo:</strong> ${u.weight}%</p>
      ${ceHtml ? `<p><strong>Resultados y Criterios evaluados:</strong> ${escXml(ceHtml)}</p>` : ""}
    `.trim();

    const secCmids: number[] = [];

    // Grade category for this UT (Weighted mean = 10, weighted by u.weight in parent)
    gradeCategoriesXml.push(`
    <grade_category id="${catId}">
      <parent>${rootGradeCatId}</parent>
      <depth>2</depth>
      <path>/${rootGradeCatId}/${catId}/</path>
      <fullname>${escXml(`UT ${u.number}: ${u.title} (${u.weight}%)`)}</fullname>
      <aggregation>10</aggregation>
      <keephigh>0</keephigh>
      <droplow>0</droplow>
      <aggregateonlygraded>1</aggregateonlygraded>
      <aggregateoutcomes>0</aggregateoutcomes>
      <timecreated>${ts}</timecreated>
      <timemodified>${ts}</timemodified>
      <hidden>0</hidden>
    </grade_category>`);

    gradeItemsXml.push(`
    <grade_item id="${catItemId}">
      <categoryid>${rootGradeCatId}</categoryid>
      <itemname>$@NULL@$</itemname>
      <itemtype>category</itemtype>
      <itemmodule>$@NULL@$</itemmodule>
      <iteminstance>${catId}</iteminstance>
      <itemnumber>$@NULL@$</itemnumber>
      <iteminfo>$@NULL@$</iteminfo>
      <idnumber>$@NULL@$</idnumber>
      <calculation>$@NULL@$</calculation>
      <gradetype>1</gradetype>
      <grademax>10.00000</grademax>
      <grademin>0.00000</grademin>
      <scaleid>$@NULL@$</scaleid>
      <outcomeid>$@NULL@$</outcomeid>
      <gradepass>5.00000</gradepass>
      <multfactor>1.00000</multfactor>
      <plusfactor>0.00000</plusfactor>
      <aggregationcoef>${u.weight.toFixed(5)}</aggregationcoef>
      <aggregationcoef2>${(u.weight / 100).toFixed(5)}</aggregationcoef2>
      <weightoverride>1</weightoverride>
      <sortorder>${sortOrder++}</sortorder>
      <display>0</display>
      <decimals>$@NULL@$</decimals>
      <hidden>0</hidden>
      <locked>0</locked>
      <locktime>0</locktime>
      <needsupdate>0</needsupdate>
      <timecreated>${ts}</timecreated>
      <timemodified>${ts}</timemodified>
    </grade_item>`);

    // 1) Resource Folder for this UT
    const folderCmid = nextCmid++;
    const folderInst = nextFolderId++;
    secCmids.push(folderCmid);
    activities.push({
      cmid: folderCmid,
      instanceId: folderInst,
      sectionId: secId,
      sectionNumber: secNum,
      moduleName: "folder",
      title: `Materiales y apuntes · UT ${u.number}`,
      introHtml: `<p>Documentación, esquemas y recursos de la ${escXml(secName)}.</p>`,
      weight: 0,
    });

    // 2) Evaluation activities for this UT
    const items = getUnitEvalItems(u);
    const totalUnitWeight = items.reduce((s, it) => s + it.weight, 0) || 1;

    for (const item of items) {
      const isQuiz = /prueba\s+objetiva|examen|cuestionario/i.test(item.label) && !u.isDual;
      const cmid = nextCmid++;
      const instId = isQuiz ? nextQuizId++ : nextAssignId++;
      secCmids.push(cmid);

      const actTitle = `${item.label} (${item.weight}%)`;
      const actIntro = `<p>Instrumento evaluable de <strong>${escXml(secName)}</strong> · Peso global: <strong>${item.weight}%</strong>.</p>${ceHtml ? `<p>CEs vinculados: ${escXml(ceHtml)}</p>` : ""}`;

      const giId = nextGradeItemId++;
      const relWeight = item.weight / totalUnitWeight;
      const actGradeItemXml = `
    <grade_item id="${giId}">
      <categoryid>${catId}</categoryid>
      <itemname>${escXml(actTitle)}</itemname>
      <itemtype>mod</itemtype>
      <itemmodule>${isQuiz ? "quiz" : "assign"}</itemmodule>
      <iteminstance>${instId}</iteminstance>
      <itemnumber>0</itemnumber>
      <iteminfo>$@NULL@$</iteminfo>
      <idnumber></idnumber>
      <calculation>$@NULL@$</calculation>
      <gradetype>1</gradetype>
      <grademax>10.00000</grademax>
      <grademin>0.00000</grademin>
      <scaleid>$@NULL@$</scaleid>
      <outcomeid>$@NULL@$</outcomeid>
      <gradepass>5.00000</gradepass>
      <multfactor>1.00000</multfactor>
      <plusfactor>0.00000</plusfactor>
      <aggregationcoef>${item.weight.toFixed(5)}</aggregationcoef>
      <aggregationcoef2>${relWeight.toFixed(5)}</aggregationcoef2>
      <weightoverride>1</weightoverride>
      <sortorder>${sortOrder++}</sortorder>
      <display>0</display>
      <decimals>$@NULL@$</decimals>
      <hidden>0</hidden>
      <locked>0</locked>
      <locktime>0</locktime>
      <needsupdate>0</needsupdate>
      <timecreated>${ts}</timecreated>
      <timemodified>${ts}</timemodified>
      <grade_grades></grade_grades>
    </grade_item>`;

      activities.push({
        cmid,
        instanceId: instId,
        sectionId: secId,
        sectionNumber: secNum,
        moduleName: isQuiz ? "quiz" : "assign",
        title: actTitle,
        introHtml: actIntro,
        weight: item.weight,
        categoryId: catId,
        gradeItemXml: actGradeItemXml,
      });
    }

    sections.push({
      id: secId,
      number: secNum,
      name: secName,
      summaryHtml,
      cmids: secCmids,
      gradeCatId: catId,
      unit: u,
    });
  });

  // Write section XMLs
  for (const sec of sections) {
    const dir = `sections/section_${sec.id}`;
    zip.file(
      `${dir}/section.xml`,
      `<?xml version="1.0" encoding="UTF-8"?>
<section id="${sec.id}">
  <number>${sec.number}</number>
  <name>${escXml(sec.name)}</name>
  <summary>${escXml(sec.summaryHtml)}</summary>
  <summaryformat>1</summaryformat>
  <sequence>${sec.cmids.join(",")}</sequence>
  <visible>1</visible>
  <availabilityjson>$@NULL@$</availabilityjson>
  <component>$@NULL@$</component>
  <itemid>$@NULL@$</itemid>
  <timemodified>${ts}</timemodified>
</section>`
    );
    zip.file(`${dir}/inforef.xml`, `<?xml version="1.0" encoding="UTF-8"?><inforef></inforef>`);
  }

  // Write activity XMLs
  for (const act of activities) {
    const dir = `activities/${act.moduleName}_${act.cmid}`;
    const ctxId = 2000 + act.cmid;

    zip.file(
      `${dir}/module.xml`,
      `<?xml version="1.0" encoding="UTF-8"?>
<module id="${act.cmid}" version="2024100700">
  <modulename>${act.moduleName}</modulename>
  <sectionid>${act.sectionId}</sectionid>
  <sectionnumber>${act.sectionNumber}</sectionnumber>
  <idnumber></idnumber>
  <added>${ts}</added>
  <score>0</score>
  <indent>0</indent>
  <visible>1</visible>
  <visibleoncoursepage>1</visibleoncoursepage>
  <visibleold>1</visibleold>
  <groupmode>0</groupmode>
  <groupingid>0</groupingid>
  <completion>0</completion>
  <completiongradeitemnumber>$@NULL@$</completiongradeitemnumber>
  <completionpassgrade>0</completionpassgrade>
  <completionview>0</completionview>
  <completionexpected>0</completionexpected>
  <availability>$@NULL@$</availability>
  <showdescription>1</showdescription>
  <downloadcontent>1</downloadcontent>
  <lang>$@NULL@$</lang>
</module>`
    );
    zip.file(`${dir}/inforef.xml`, `<?xml version="1.0" encoding="UTF-8"?><inforef></inforef>`);
    zip.file(
      `${dir}/roles.xml`,
      `<?xml version="1.0" encoding="UTF-8"?><roles><role_overrides></role_overrides><role_assignments></role_assignments></roles>`
    );
    zip.file(
      `${dir}/grades.xml`,
      `<?xml version="1.0" encoding="UTF-8"?><activity_gradebook><grade_items>${act.gradeItemXml || ""}</grade_items><grade_letters></grade_letters></activity_gradebook>`
    );
    zip.file(
      `${dir}/grade_history.xml`,
      `<?xml version="1.0" encoding="UTF-8"?><grade_history><grade_grades></grade_grades></grade_history>`
    );
    zip.file(`${dir}/calendar.xml`, `<?xml version="1.0" encoding="UTF-8"?><events></events>`);
    zip.file(`${dir}/comments.xml`, `<?xml version="1.0" encoding="UTF-8"?><comments></comments>`);
    zip.file(
      `${dir}/competencies.xml`,
      `<?xml version="1.0" encoding="UTF-8"?><course_module_competencies><competencies></competencies></course_module_competencies>`
    );
    zip.file(`${dir}/completion.xml`, `<?xml version="1.0" encoding="UTF-8"?><completions></completions>`);
    zip.file(
      `${dir}/filters.xml`,
      `<?xml version="1.0" encoding="UTF-8"?><filters><filter_actives></filter_actives><filter_configs></filter_configs></filters>`
    );
    zip.file(`${dir}/logs.xml`, `<?xml version="1.0" encoding="UTF-8"?><logs></logs>`);

    if (act.moduleName === "quiz") {
      zip.file(
        `${dir}/quiz.xml`,
        `<?xml version="1.0" encoding="UTF-8"?>
<activity id="${act.instanceId}" moduleid="${act.cmid}" modulename="quiz" contextid="${ctxId}">
  <quiz id="${act.instanceId}">
    <name>${escXml(act.title)}</name>
    <intro>${escXml(act.introHtml)}</intro>
    <introformat>1</introformat>
    <timeopen>0</timeopen>
    <timeclose>0</timeclose>
    <timelimit>0</timelimit>
    <overduehandling>autosubmit</overduehandling>
    <graceperiod>0</graceperiod>
    <preferredbehaviour>deferredfeedback</preferredbehaviour>
    <canredoquestions>0</canredoquestions>
    <attempts_number>1</attempts_number>
    <attemptonlast>0</attemptonlast>
    <grademethod>1</grademethod>
    <decimalpoints>2</decimalpoints>
    <questiondecimalpoints>-1</questiondecimalpoints>
    <reviewattempt>69888</reviewattempt>
    <reviewcorrectness>4352</reviewcorrectness>
    <reviewmaxmarks>4352</reviewmaxmarks>
    <reviewmarks>4352</reviewmarks>
    <reviewspecificfeedback>4352</reviewspecificfeedback>
    <reviewgeneralfeedback>4352</reviewgeneralfeedback>
    <reviewrightanswer>4352</reviewrightanswer>
    <reviewoverallfeedback>4352</reviewoverallfeedback>
    <questionsperpage>1</questionsperpage>
    <navmethod>free</navmethod>
    <shuffleanswers>1</shuffleanswers>
    <sumgrades>0.00000</sumgrades>
    <grade>10.00000</grade>
    <timecreated>${ts}</timecreated>
    <timemodified>${ts}</timemodified>
    <password></password>
    <subnet></subnet>
    <browsersecurity>-</browsersecurity>
    <delay1>0</delay1>
    <delay2>0</delay2>
    <showuserpicture>0</showuserpicture>
    <showblocks>0</showblocks>
    <completionattemptsexhausted>0</completionattemptsexhausted>
    <completionminattempts>0</completionminattempts>
    <allowofflineattempts>0</allowofflineattempts>
    <quiz_grade_items></quiz_grade_items>
    <question_instances></question_instances>
    <sections><section id="${10000 + act.instanceId}"><firstslot>1</firstslot><heading></heading><shufflequestions>0</shufflequestions></section></sections>
    <feedbacks></feedbacks>
    <overrides></overrides>
    <grades></grades>
    <attempts></attempts>
  </quiz>
</activity>`
      );
    } else if (act.moduleName === "assign") {
      const pcBase = 20000 + act.instanceId * 10;
      zip.file(
        `${dir}/assign.xml`,
        `<?xml version="1.0" encoding="UTF-8"?>
<activity id="${act.instanceId}" moduleid="${act.cmid}" modulename="assign" contextid="${ctxId}">
  <assign id="${act.instanceId}">
    <name>${escXml(act.title)}</name>
    <intro>${escXml(act.introHtml)}</intro>
    <introformat>1</introformat>
    <alwaysshowdescription>1</alwaysshowdescription>
    <submissiondrafts>0</submissiondrafts>
    <sendnotifications>0</sendnotifications>
    <sendlatenotifications>0</sendlatenotifications>
    <sendstudentnotifications>1</sendstudentnotifications>
    <duedate>0</duedate>
    <cutoffdate>0</cutoffdate>
    <gradingduedate>0</gradingduedate>
    <allowsubmissionsfromdate>0</allowsubmissionsfromdate>
    <grade>10</grade>
    <timemodified>${ts}</timemodified>
    <completionsubmit>1</completionsubmit>
    <requiresubmissionstatement>0</requiresubmissionstatement>
    <teamsubmission>0</teamsubmission>
    <requireallteammemberssubmit>0</requireallteammemberssubmit>
    <teamsubmissiongroupingid>0</teamsubmissiongroupingid>
    <blindmarking>0</blindmarking>
    <hidegrader>0</hidegrader>
    <revealidentities>0</revealidentities>
    <attemptreopenmethod>none</attemptreopenmethod>
    <maxattempts>-1</maxattempts>
    <markingworkflow>0</markingworkflow>
    <markingallocation>0</markingallocation>
    <markinganonymous>0</markinganonymous>
    <preventsubmissionnotingroup>0</preventsubmissionnotingroup>
    <activity></activity>
    <activityformat>1</activityformat>
    <timelimit>0</timelimit>
    <submissionattachments>0</submissionattachments>
    <userflags></userflags>
    <submissions></submissions>
    <grades></grades>
    <plugin_configs>
      <plugin_config id="${pcBase + 1}"><plugin>file</plugin><subtype>assignsubmission</subtype><name>enabled</name><value>1</value></plugin_config>
      <plugin_config id="${pcBase + 2}"><plugin>file</plugin><subtype>assignsubmission</subtype><name>maxfilesubmissions</name><value>5</value></plugin_config>
      <plugin_config id="${pcBase + 3}"><plugin>onlinetext</plugin><subtype>assignsubmission</subtype><name>enabled</name><value>1</value></plugin_config>
      <plugin_config id="${pcBase + 4}"><plugin>comments</plugin><subtype>assignfeedback</subtype><name>enabled</name><value>1</value></plugin_config>
    </plugin_configs>
    <overrides></overrides>
  </assign>
</activity>`
      );
    } else {
      zip.file(
        `${dir}/folder.xml`,
        `<?xml version="1.0" encoding="UTF-8"?>
<activity id="${act.instanceId}" moduleid="${act.cmid}" modulename="folder" contextid="${ctxId}">
  <folder id="${act.instanceId}">
    <name>${escXml(act.title)}</name>
    <intro>${escXml(act.introHtml)}</intro>
    <introformat>1</introformat>
    <revision>1</revision>
    <timemodified>${ts}</timemodified>
    <display>0</display>
    <showexpanded>1</showexpanded>
    <showdownloadfolder>1</showdownloadfolder>
    <forcedownload>1</forcedownload>
  </folder>
</activity>`
      );
    }
  }

  // Course XML
  const shortname = `${curriculum.acronym}_${draft.schoolYear}`;
  const fullname = `${curriculum.acronym} - ${curriculum.name} (${draft.schoolYear})`;
  zip.file(
    "course/course.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<course id="${courseId}" contextid="${courseContextId}">
  <shortname>${escXml(shortname)}</shortname>
  <fullname>${escXml(fullname)}</fullname>
  <idnumber>${escXml(curriculum.code)}</idnumber>
  <summary>${escXml(generalSummary)}</summary>
  <summaryformat>1</summaryformat>
  <format>topics</format>
  <showgrades>1</showgrades>
  <newsitems>5</newsitems>
  <startdate>${ts}</startdate>
  <enddate>0</enddate>
  <marker>0</marker>
  <maxbytes>0</maxbytes>
  <legacyfiles>0</legacyfiles>
  <showreports>0</showreports>
  <visible>1</visible>
  <groupmode>0</groupmode>
  <groupmodeforce>0</groupmodeforce>
  <defaultgroupingid>0</defaultgroupingid>
  <lang>es</lang>
  <theme></theme>
  <timecreated>${ts}</timecreated>
  <timemodified>${ts}</timemodified>
  <requested>0</requested>
  <showactivitydates>1</showactivitydates>
  <showcompletionconditions>1</showcompletionconditions>
  <pdfexportfont>$@NULL@$</pdfexportfont>
  <enablecompletion>1</enablecompletion>
  <completionstartonenrol>0</completionstartonenrol>
  <completionnotify>0</completionnotify>
  <category id="1"><name>CIFP Los Gladiolos</name><description></description></category>
  <tags></tags>
  <customfields></customfields>
  <courseformatoptions>
    <courseformatoption><format>topics</format><sectionid>0</sectionid><name>hiddensections</name><value>0</value></courseformatoption>
    <courseformatoption><format>topics</format><sectionid>0</sectionid><name>coursedisplay</name><value>0</value></courseformatoption>
  </courseformatoptions>
</course>`
  );
  zip.file("course/inforef.xml", `<?xml version="1.0" encoding="UTF-8"?><inforef></inforef>`);
  zip.file("course/enrolments.xml", `<?xml version="1.0" encoding="UTF-8"?><enrolments><enrols></enrols></enrolments>`);
  zip.file("course/roles.xml", `<?xml version="1.0" encoding="UTF-8"?><roles><role_overrides></role_overrides><role_assignments></role_assignments></roles>`);
  zip.file("course/completiondefaults.xml", `<?xml version="1.0" encoding="UTF-8"?><course_completion_defaults></course_completion_defaults>`);
  zip.file("course/calendar.xml", `<?xml version="1.0" encoding="UTF-8"?><events></events>`);
  zip.file("course/comments.xml", `<?xml version="1.0" encoding="UTF-8"?><comments></comments>`);
  zip.file("course/competencies.xml", `<?xml version="1.0" encoding="UTF-8"?><course_competencies><competencies></competencies></course_competencies>`);
  zip.file("course/filters.xml", `<?xml version="1.0" encoding="UTF-8"?><filters><filter_actives></filter_actives><filter_configs></filter_configs></filters>`);
  zip.file("course/logs.xml", `<?xml version="1.0" encoding="UTF-8"?><logs></logs>`);

  // Gradebook XML
  zip.file(
    "gradebook.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<gradebook>
  <attributes></attributes>
  <grade_categories>${gradeCategoriesXml.join("")}
  </grade_categories>
  <grade_items>${gradeItemsXml.join("")}
  </grade_items>
  <grade_letters></grade_letters>
  <grade_settings>
    <grade_setting id="1"><name>minmaxtouse</name><value>1</value></grade_setting>
  </grade_settings>
</gradebook>`
  );

  // Required root XML stubs
  zip.file("files.xml", `<?xml version="1.0" encoding="UTF-8"?><files></files>`);
  zip.file("groups.xml", `<?xml version="1.0" encoding="UTF-8"?><groups><groupings></groupings></groups>`);
  zip.file("outcomes.xml", `<?xml version="1.0" encoding="UTF-8"?><outcomes_definition></outcomes_definition>`);
  zip.file("questions.xml", `<?xml version="1.0" encoding="UTF-8"?><question_categories></question_categories>`);
  zip.file("roles.xml", `<?xml version="1.0" encoding="UTF-8"?><roles_definition></roles_definition>`);
  zip.file("scales.xml", `<?xml version="1.0" encoding="UTF-8"?><scales_definition></scales_definition>`);
  zip.file("users.xml", `<?xml version="1.0" encoding="UTF-8"?><users></users>`);
  zip.file("badges.xml", `<?xml version="1.0" encoding="UTF-8"?><badges></badges>`);
  zip.file("completion.xml", `<?xml version="1.0" encoding="UTF-8"?><course_completion></course_completion>`);
  zip.file("grade_history.xml", `<?xml version="1.0" encoding="UTF-8"?><grade_history><grade_grades></grade_grades></grade_history>`);

  // Master moodle_backup.xml
  const contentsActivities = activities
    .map(
      (a) => `
      <activity>
        <moduleid>${a.cmid}</moduleid>
        <sectionid>${a.sectionId}</sectionid>
        <modulename>${a.moduleName}</modulename>
        <title>${escXml(a.title)}</title>
        <directory>activities/${a.moduleName}_${a.cmid}</directory>
      </activity>`
    )
    .join("");

  const contentsSections = sections
    .map(
      (s) => `
      <section>
        <sectionid>${s.id}</sectionid>
        <title>${escXml(s.name)}</title>
        <directory>sections/section_${s.id}</directory>
      </section>`
    )
    .join("");

  const settingsSections = sections
    .map(
      (s) => `
      <setting><level>section</level><section>section_${s.id}</section><name>section_${s.id}_included</name><value>1</value></setting>
      <setting><level>section</level><section>section_${s.id}</section><name>section_${s.id}_userinfo</name><value>0</value></setting>`
    )
    .join("");

  const settingsActivities = activities
    .map(
      (a) => `
      <setting><level>activity</level><activity>${a.moduleName}_${a.cmid}</activity><name>${a.moduleName}_${a.cmid}_included</name><value>1</value></setting>
      <setting><level>activity</level><activity>${a.moduleName}_${a.cmid}</activity><name>${a.moduleName}_${a.cmid}_userinfo</name><value>0</value></setting>`
    )
    .join("");

  zip.file(
    "moodle_backup.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<moodle_backup>
  <information>
    <name>${escXml(`${shortname}_aula.mbz`)}</name>
    <moodle_version>2024100700</moodle_version>
    <moodle_release>4.5</moodle_release>
    <backup_version>2024100700</backup_version>
    <backup_release>4.5</backup_release>
    <backup_date>${ts}</backup_date>
    <mnet_remoteusers>0</mnet_remoteusers>
    <include_files>0</include_files>
    <include_file_references_to_external_content>0</include_file_references_to_external_content>
    <original_wwwroot>https://campus.cifplosgladiolos.es</original_wwwroot>
    <original_site_identifier_hash>gladiolos-pd-generator</original_site_identifier_hash>
    <original_course_id>${courseId}</original_course_id>
    <original_course_format>topics</original_course_format>
    <original_course_fullname>${escXml(fullname)}</original_course_fullname>
    <original_course_shortname>${escXml(shortname)}</original_course_shortname>
    <original_course_startdate>${ts}</original_course_startdate>
    <original_course_enddate>0</original_course_enddate>
    <original_course_contextid>${courseContextId}</original_course_contextid>
    <original_system_contextid>1</original_system_contextid>
    <details>
      <detail backup_id="gladiolos_${ts}">
        <type>course</type>
        <format>moodle2</format>
        <interactive>1</interactive>
        <mode>10</mode>
        <execution>1</execution>
        <executiontime>0</executiontime>
      </detail>
    </details>
    <contents>
      <activities>${contentsActivities}
      </activities>
      <sections>${contentsSections}
      </sections>
      <course>
        <courseid>${courseId}</courseid>
        <title>${escXml(shortname)}</title>
        <directory>course</directory>
      </course>
    </contents>
    <settings>
      <setting><level>root</level><name>filename</name><value>${escXml(`${shortname}_aula.mbz`)}</value></setting>
      <setting><level>root</level><name>users</name><value>0</value></setting>
      <setting><level>root</level><name>anonymize</name><value>0</value></setting>
      <setting><level>root</level><name>role_assignments</name><value>0</value></setting>
      <setting><level>root</level><name>activities</name><value>1</value></setting>
      <setting><level>root</level><name>blocks</name><value>0</value></setting>
      <setting><level>root</level><name>files</name><value>0</value></setting>
      <setting><level>root</level><name>filters</name><value>0</value></setting>
      <setting><level>root</level><name>comments</name><value>0</value></setting>
      <setting><level>root</level><name>badges</name><value>0</value></setting>
      <setting><level>root</level><name>calendarevents</name><value>0</value></setting>
      <setting><level>root</level><name>userscompletion</name><value>0</value></setting>
      <setting><level>root</level><name>logs</name><value>0</value></setting>
      <setting><level>root</level><name>grade_histories</name><value>0</value></setting>
      <setting><level>root</level><name>questionbank</name><value>0</value></setting>
      <setting><level>root</level><name>groups</name><value>0</value></setting>
      <setting><level>root</level><name>competencies</name><value>0</value></setting>
      ${settingsSections}
      ${settingsActivities}
    </settings>
  </information>
</moodle_backup>`
  );

  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
