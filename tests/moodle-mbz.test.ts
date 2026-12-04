import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { getCalendar, getCurriculumById } from "@/lib/catalog";
import { generateMoodleMbz } from "@/lib/moodle/generate-moodle-mbz";
import { createPresetDraft } from "@/lib/validator";

describe("Moodle .mbz course backup generator", () => {
  it("generates a valid Moodle 4.5 .mbz with 1 section per UT, quizzes for Pruebas objetivas, assigns for other tests, folders, and UT gradebook", async () => {
    const draft = createPresetDraft("rsa-0857");
    const cur = getCurriculumById("rsa-0857")!;
    const buf = await generateMoodleMbz(draft, cur, getCalendar());

    const zip = await JSZip.loadAsync(buf);
    const backupXml = await zip.file("moodle_backup.xml")!.async("string");
    const gradebookXml = await zip.file("gradebook.xml")!.async("string");
    const courseXml = await zip.file("course/course.xml")!.async("string");
    const sectionXml = await zip.file("sections/section_10/section.xml")!.async("string");
    const folderModuleXml = await zip.file("activities/folder_101/module.xml")!.async("string");
    const quizXml = await zip.file("activities/quiz_102/quiz.xml")!.async("string");
    const assignEntry = Object.keys(zip.files).find((k) => /^activities\/assign_\d+\/assign\.xml$/.test(k));

    expect(backupXml).toContain("<moodle_version>2024100700</moodle_version>");
    expect(backupXml).toContain("<moodle_release>4.5</moodle_release>");
    expect(backupXml).toContain("<backup_version>2024100700</backup_version>");
    expect(backupXml).toContain("<backup_release>4.5</backup_release>");
    expect(courseXml).toContain("<pdfexportfont>$@NULL@$</pdfexportfont>");
    expect(sectionXml).toContain("<component>$@NULL@$</component>");
    expect(folderModuleXml).toContain('version="2024100700"');
    expect(folderModuleXml).toContain("<downloadcontent>1</downloadcontent>");
    expect(quizXml).toContain("<reviewmaxmarks>4352</reviewmaxmarks>");
    expect(quizXml).toContain("<quiz_grade_items></quiz_grade_items>");
    expect(assignEntry).toBeTruthy();
    const assignXml = await zip.file(assignEntry!)!.async("string");
    expect(assignXml).toContain("<markinganonymous>0</markinganonymous>");
    expect(assignXml).toContain("<submissionattachments>0</submissionattachments>");
    // 1 general section + 10 UTs = 11 sections
    expect((backupXml.match(/<sectionid>/g) || []).length).toBeGreaterThanOrEqual(11);
    // Quizzes for Pruebas objetivas (9 center UTs)
    expect((backupXml.match(/<modulename>quiz<\/modulename>/g) || []).length).toBe(9);
    // Folders (1 per UT = 10)
    expect((backupXml.match(/<modulename>folder<\/modulename>/g) || []).length).toBe(10);
    // Gradebook has 1 root + 10 UT categories = 11 categories
    expect((gradebookXml.match(/<grade_category id=/g) || []).length).toBe(11);
    expect(gradebookXml).toContain("UT 10: DUAL");
    // Moodle 4.5 requires grades.xml and grade_history.xml in every activity directory (including folders)
    expect(zip.file("activities/folder_101/grades.xml")).toBeTruthy();
    expect(zip.file("activities/folder_101/grade_history.xml")).toBeTruthy();
    expect(zip.file("activities/folder_101/filters.xml")).toBeTruthy();
  });
});
