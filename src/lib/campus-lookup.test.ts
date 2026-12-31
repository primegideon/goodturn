import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidEmailAddress,
  normalizeAcademicDomain,
  resolveLocalCampusFromEmail,
} from "./campus-lookup";

test("rejects malformed academic email inputs like @.edu and generic subdomain-only addresses", () => {
  for (const invalid of [
    "@.edu",
    "me@.edu",
    "me@.edu.gh",
    "me@.ac.uk",
    "@ucc.edu.gh",
    "me@edu",
    "me@edu.gh",
    "me@ucc.edu.",
    "me@a..edu",
    "me@mail.edu.gh",
    "me@student.edu",
  ]) {
    const res = resolveLocalCampusFromEmail(invalid);
    assert.equal(res.matched, false, `Expected ${invalid} NOT to match`);
    assert.equal(res.isSandbox, true, `Expected ${invalid} to stay sandbox`);
  }

  assert.equal(isValidEmailAddress("@.edu"), false);
  assert.equal(isValidEmailAddress("me@.edu"), false);
  assert.equal(isValidEmailAddress("me@ucc.edu.gh"), true);
  assert.equal(normalizeAcademicDomain("stu.edu"), "stu.edu");
});

test("resolves real universities whose root domains start with stu.", () => {
  assert.equal(
    resolveLocalCampusFromEmail("me@stu.edu").schoolName,
    "St. Thomas University (FL)"
  );
  assert.equal(
    resolveLocalCampusFromEmail("me@stu.edu.gh").schoolName,
    "Sunyani Technical University"
  );
  assert.equal(
    resolveLocalCampusFromEmail("me@stu.edu.cn").schoolName,
    "Shantou University"
  );
});

test("disambiguates all UCC shared-acronym domains accurately by full domain", () => {
  assert.equal(
    resolveLocalCampusFromEmail("gideon.owusu006@stu.ucc.edu.gh").schoolName,
    "University of Cape Coast"
  );
  assert.equal(
    resolveLocalCampusFromEmail("me@ucc.edu").schoolName,
    "Union College of Union County, NJ"
  );
  assert.equal(
    resolveLocalCampusFromEmail("me@ucc.ie").schoolName,
    "University College Cork"
  );
  assert.equal(
    resolveLocalCampusFromEmail("me@ucc.edu.co").schoolName,
    "Universidad Cooperativa de Colombia"
  );
  assert.equal(
    resolveLocalCampusFromEmail("me@ucc.edu.ni").schoolName,
    "Universidad Ciencias Comerciales"
  );
});

test("disambiguates other shared acronyms (ug, ttu, ucl, cmu, uu) by full domain", () => {
  assert.equal(resolveLocalCampusFromEmail("a@ug.edu.gh").schoolName, "University of Ghana");
  assert.equal(
    resolveLocalCampusFromEmail("a@ug.edu.ec").schoolName,
    "Universidad de Guayaquil"
  );
  assert.equal(
    resolveLocalCampusFromEmail("a@ttu.edu.gh").schoolName,
    "Takoradi Technical University"
  );
  assert.equal(resolveLocalCampusFromEmail("a@ttu.edu").schoolName, "Texas Tech University");
  assert.equal(
    resolveLocalCampusFromEmail("a@ucl.ac.uk").schoolName,
    "University College London, University of London"
  );
  assert.equal(
    resolveLocalCampusFromEmail("a@ucl.ac.be").schoolName,
    "Université Catholique de Louvain"
  );
  assert.equal(
    resolveLocalCampusFromEmail("a@cmu.edu").schoolName,
    "Carnegie Mellon University"
  );
  assert.equal(resolveLocalCampusFromEmail("a@cmu.ac.th").schoolName, "Chiang Mai University");
  assert.equal(resolveLocalCampusFromEmail("a@uu.se").schoolName, "Uppsala University");
  assert.equal(resolveLocalCampusFromEmail("a@uu.edu").schoolName, "Union University");
});

test("unknown valid academic domain shows normalized domain without fabricating ' University'", () => {
  const res = resolveLocalCampusFromEmail("student@mail.xyz.edu.gh");
  assert.deepEqual(res, {
    matched: true,
    isSandbox: false,
    schoolName: "xyz.edu.gh",
    isExactName: false,
  });
});

test("personal email domains fall back to Demo Campus sandbox", () => {
  assert.deepEqual(resolveLocalCampusFromEmail("alex@gmail.com"), {
    matched: false,
    isSandbox: true,
    schoolName: "Demo Campus",
    isExactName: false,
  });
});

test("resolves arbitrary and multi-level university subdomains globally", () => {
  assert.equal(resolveLocalCampusFromEmail("a@st.ug.edu.gh").schoolName, "University of Ghana");
  assert.equal(
    resolveLocalCampusFromEmail("a@students.mail.ucc.edu.gh").schoolName,
    "University of Cape Coast"
  );
  assert.equal(
    resolveLocalCampusFromEmail("a@g.ucla.edu").schoolName,
    "University of California, Los Angeles"
  );
  assert.equal(
    resolveLocalCampusFromEmail("a@g.harvard.edu").schoolName,
    "Harvard University"
  );
  assert.equal(
    resolveLocalCampusFromEmail("a@cs.stanford.edu").schoolName,
    "Stanford University"
  );
  assert.equal(
    resolveLocalCampusFromEmail("a@jesus.ox.ac.uk").schoolName,
    "University of Oxford"
  );
  assert.equal(
    resolveLocalCampusFromEmail("a@umail.ucc.ie").schoolName,
    "University College Cork"
  );
  assert.equal(
    resolveLocalCampusFromEmail("a@student.mail.rmit.edu.au").schoolName,
    "Royal Melbourne Institute of Technology"
  );
});

test("extracts root domain for unlisted academic institutions and blocks academia.edu", () => {
  assert.deepEqual(resolveLocalCampusFromEmail("a@st.upsa.edu.gh"), {
    matched: true,
    isSandbox: false,
    schoolName: "upsa.edu.gh",
    isExactName: false,
  });
  assert.deepEqual(resolveLocalCampusFromEmail("a@student.mail.newuni.ac.uk"), {
    matched: true,
    isSandbox: false,
    schoolName: "newuni.ac.uk",
    isExactName: false,
  });
  assert.equal(resolveLocalCampusFromEmail("a@academia.edu").isSandbox, true);
  assert.equal(resolveLocalCampusFromEmail("a@mail.academia.edu").isSandbox, true);
  assert.equal(resolveLocalCampusFromEmail("a@st.edu.gh").isSandbox, true);
});

test("keeps unrelated Australian state education schools in separate campuses", () => {
  assert.equal(
    resolveLocalCampusFromEmail("a@school-a.nsw.edu.au").schoolName,
    "school-a.nsw.edu.au"
  );
  assert.equal(
    resolveLocalCampusFromEmail("a@school-b.nsw.edu.au").schoolName,
    "school-b.nsw.edu.au"
  );
  assert.equal(
    resolveLocalCampusFromEmail("a@student.school-a.vic.edu.au").schoolName,
    "school-a.vic.edu.au"
  );
  assert.equal(resolveLocalCampusFromEmail("a@nsw.edu.au").isSandbox, true);
  assert.equal(resolveLocalCampusFromEmail("a@mail.nsw.edu.au").isSandbox, true);
});
