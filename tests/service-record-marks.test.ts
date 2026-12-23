import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { encodeBccRemarks } from "../lib/utils/bcc-report";
import {
  courseMarkSummary,
  readableSubjectMarks,
  selectServiceRecordCourses,
} from "../lib/utils/service-record-marks";
import type { StudentServiceRecord } from "../lib/utils/student-service-record";

const encoded = encodeBccRemarks({
  section: "theory",
  theory: 87.5,
  practical: null,
  total: 87.5,
  weight: 4,
  courseGrade: "B",
  courseRemarks: "Very Good",
});

describe("training record marks", () => {
  it("shows stored theory, practical, total, weight, grade, and remarks separately", () => {
    const row = readableSubjectMarks({
      subjectName: "Artillery Fire Control Instruments (AFCS)",
      marksObtained: "3.50",
      maxMarks: "4.00",
      grade: "B",
      percentage: 87.5,
      remarks: encoded,
    });

    assert.equal(row.theory, "87.5");
    assert.equal(row.practical, "—");
    assert.equal(row.total, "87.5");
    assert.equal(row.weight, "4");
    assert.equal(row.grade, "B");
    assert.equal(row.remarks, "Very Good");
    assert.equal(row.remarks.includes("BCC1:"), false);
  });

  it("does not invent theory or practical when the stored remarks are plain text", () => {
    const row = readableSubjectMarks({
      subjectName: "Gunnery",
      marksObtained: "70",
      maxMarks: "100",
      grade: "B",
      percentage: 70,
      remarks: "Passed",
    });

    assert.equal(row.theory, "—");
    assert.equal(row.practical, "—");
    assert.equal(row.total, "70.0");
    assert.equal(row.weight, "—");
    assert.equal(row.remarks, "Passed");
  });

  it("keeps only the chosen courses", () => {
    const record = {
      student: {
        armyNumber: "SN-1",
        fullName: "Test Student",
        rank: "Capt",
        gender: "male",
        dateOfBirth: null,
        unit: null,
        phone: null,
        email: null,
        isActive: true,
        notes: null,
      },
      summary: {
        totalCourses: 2,
        completed: 2,
        passed: 2,
        failed: 0,
        incomplete: 0,
        indiscipline: 0,
        enrolled: 0,
        inProgress: 0,
        withdrawn: 0,
        subjectResults: 2,
      },
      activeBan: { blocked: false, message: "", eligibleAfter: null },
      indisciplineHistory: [],
      generatedAt: new Date("2026-12-22"),
      referenceNumber: "STR-SN1-20261222",
      enrollments: [
        {
          enrollmentId: 1,
          courseCode: "BCC",
          courseName: "Basic Course",
          intakeNumber: "BCC-1",
          year: 2025,
          rankAtEnrollment: "Capt",
          unitAtEnrollment: null,
          status: "completed",
          averageMarks: "80",
          grade: "B",
          position: 1,
          ceasedAt: null,
          passingMark: 50,
          commanderName: null,
          coordinatorName: null,
          startDate: "2025-01-01",
          endDate: null,
          subjects: [
            {
              subjectName: "Artillery Fire Control Instruments (AFCS)",
              marksObtained: "3.50",
              maxMarks: "4.00",
              grade: "B",
              percentage: 87.5,
              remarks: encoded,
            },
          ],
        },
        {
          enrollmentId: 2,
          courseCode: "GMC",
          courseName: "Gunnery",
          intakeNumber: "GMC-1",
          year: 2026,
          rankAtEnrollment: "Capt",
          unitAtEnrollment: null,
          status: "completed",
          averageMarks: "70",
          grade: "B",
          position: 2,
          ceasedAt: null,
          passingMark: 50,
          commanderName: null,
          coordinatorName: null,
          startDate: "2026-01-01",
          endDate: null,
          subjects: [
            {
              subjectName: "Gunnery",
              marksObtained: "70",
              maxMarks: "100",
              grade: "B",
              percentage: 70,
              remarks: "Passed",
            },
          ],
        },
      ],
    } as StudentServiceRecord;

    const one = selectServiceRecordCourses(record, [1]);
    assert.deepEqual(one.enrollments.map((enrollment) => enrollment.courseCode), ["BCC"]);
    assert.equal(one.summary.totalCourses, 1);
    assert.equal(courseMarkSummary(one.enrollments[0].subjects).courseRemarks, "Very Good");

    const two = selectServiceRecordCourses(record, [1, 2]);
    assert.equal(two.enrollments.length, 2);
    assert.equal(two.summary.subjectResults, 2);
  });
});
