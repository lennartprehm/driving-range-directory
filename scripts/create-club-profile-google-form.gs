/**
 * Rangely - Golf Club Profile Update Form generator
 *
 * How to use:
 * 1) Go to https://script.google.com
 * 2) Create a new project
 * 3) Paste this file
 * 4) Run createRangelyClubForm()
 * 5) Approve permissions
 * 6) Copy the printed Form URL from Logs
 */
function createRangelyClubForm() {
  var form = FormApp.create("Rangely Club Profile Update Form");
  form.setDescription(
    "Please complete this short form so we can keep your driving range profile accurate for visitors."
  );
  form.setCollectEmail(true);
  form.setAllowResponseEdits(true);
  form.setProgressBar(true);
  form.setConfirmationMessage(
    "Thanks for submitting your profile details. We will review and update your Rangely listing shortly."
  );

  var referenceItem = form
    .addTextItem()
    .setTitle("Rangely reference code")
    .setHelpText("Prefilled by Rangely. Please leave this unchanged.")
    .setRequired(true);
  var emailItem = form
    .addTextItem()
    .setTitle("Club contact email")
    .setHelpText("Prefilled by Rangely. Update only if this is incorrect.")
    .setRequired(true)
    .setValidation(
      FormApp.createTextValidation()
        .requireTextIsEmail()
        .setHelpText("Please enter a valid email address.")
        .build()
    );

  form.addSectionHeaderItem().setTitle("Range setup");

  form
    .addMultipleChoiceItem()
    .setTitle("Access")
    .setChoiceValues(["Open to non-members", "Members only", "Not sure"])
    .setRequired(true);

  form
    .addCheckboxItem()
    .setTitle("Range type")
    .setChoiceValues(["Outdoor", "Covered", "Indoor"])
    .setRequired(true);

  form
    .addTextItem()
    .setTitle("Number of bays")
    .setHelpText("Enter a whole number, if known.")
    .setValidation(
      FormApp.createTextValidation()
        .requireNumberGreaterThan(0)
        .setHelpText("Please enter a number greater than 0.")
        .build()
    );

  form
    .addMultipleChoiceItem()
    .setTitle("Tracer / ball-tracking system")
    .setChoiceValues(["Toptracer", "Trackman", "Inrange", "Foresight", "Other", "None"])
    .setRequired(true);

  form
    .addTextItem()
    .setTitle("If 'Other', which tracking system?");

  form
    .addMultipleChoiceItem()
    .setTitle("Floodlights available for night practice?")
    .setChoiceValues(["Yes", "No", "Partially"])
    .setRequired(true);

  form
    .addParagraphTextItem()
    .setTitle("Operating hours")
    .setHelpText("Example: Mon-Fri 07:00-21:00, Sat-Sun 08:00-20:00");

  form
    .addMultipleChoiceItem()
    .setTitle("Booking / reservation system")
    .setChoiceValues([
      "Booking required",
      "Booking available",
      "Walk-in",
      "Walk-in preferred",
      "Walk-in or booking"
    ])
    .setRequired(true);

  form
    .addMultipleChoiceItem()
    .setTitle("Club rental")
    .setChoiceValues(["Available", "Unavailable", "Available on site", "Not sure"])
    .setRequired(true);

  form.addSectionHeaderItem().setTitle("Pricing and facilities");

  form
    .addMultipleChoiceItem()
    .setTitle("Pricing model")
    .setChoiceValues(["Per basket", "Timed bay (unlimited balls)", "Timed session", "Other", "Not sure"])
    .setRequired(true);

  form
    .addParagraphTextItem()
    .setTitle("Pricing examples")
    .setHelpText("Examples: 50 balls GBP 8, 100 balls GBP 14, 1 hour bay GBP 25");

  form
    .addCheckboxItem()
    .setTitle("Facilities available")
    .setChoiceValues([
      "Short game area",
      "Putting green",
      "Grass tee area",
      "Coaching / lessons",
      "Pro shop",
      "Cafe / clubhouse",
      "Toilets",
      "Free parking"
    ]);

  form
    .addParagraphTextItem()
    .setTitle("Anything else visitors should know?");

  form
    .addParagraphTextItem()
    .setTitle("Optional: updates or corrections to your existing Rangely profile");

  Logger.log("Reference item ID: " + referenceItem.getId());
  Logger.log("Email item ID: " + emailItem.getId());
  Logger.log("Form edit URL: " + form.getEditUrl());
  Logger.log("Form live URL: https://docs.google.com/forms/d/" + form.getId() + "/viewform");
}

function buildRangelyPrefilledLink(formId, referenceCode, email) {
  var form = FormApp.openById(formId);
  var textItems = form
    .getItems(FormApp.ItemType.TEXT)
    .map(function (item) {
      return item.asTextItem();
    });
  var refItem = textItems.find(function (item) {
    return item.getTitle() === "Rangely reference code";
  });
  var emailItem = textItems.find(function (item) {
    return item.getTitle() === "Club contact email";
  });

  if (!refItem) {
    throw new Error("Rangely reference code field not found.");
  }
  if (!emailItem) {
    throw new Error("Club contact email field not found.");
  }
  if (!email || !String(email).includes("@")) {
    throw new Error("A valid email is required.");
  }

  var response = form.createResponse();
  response.withItemResponse(refItem.createResponse(String(referenceCode)));
  response.withItemResponse(emailItem.createResponse(String(email).trim().toLowerCase()));
  var url = response.toPrefilledUrl();
  Logger.log("Prefilled URL: " + url);
  return url;
}

function createRangelyOutreachSheet() {
  var spreadsheet = SpreadsheetApp.create("Rangely Club Outreach");
  var sheet = spreadsheet.getSheets()[0];
  sheet.setName("clubs");
  sheet
    .getRange(1, 1, 1, 6)
    .setValues([["reference_code", "email", "club_name", "prefilled_url", "status", "notes"]]);
  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, 6);

  Logger.log("Sheet URL: " + spreadsheet.getUrl());
  return spreadsheet.getUrl();
}

function generateAllPrefilledLinksFromSheet(formId, sheetId) {
  var spreadsheet = SpreadsheetApp.openById(sheetId);
  var sheet = spreadsheet.getSheetByName("clubs");
  if (!sheet) throw new Error('Sheet "clubs" not found.');

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    Logger.log("No rows found under header.");
    return;
  }

  var rows = sheet.getRange(2, 1, lastRow - 1, 6).getValues();
  var seen = {};
  var generated = 0;
  var skipped = 0;

  for (var i = 0; i < rows.length; i++) {
    var referenceCode = String(rows[i][0] || "").trim();
    var email = String(rows[i][1] || "").trim().toLowerCase();
    var existingUrl = String(rows[i][3] || "").trim();
    if (!referenceCode || !email) {
      rows[i][4] = "missing_data";
      skipped++;
      continue;
    }
    if (existingUrl) {
      rows[i][4] = rows[i][4] || "already_generated";
      skipped++;
      continue;
    }

    var dedupeKey = referenceCode + "|" + email;
    if (seen[dedupeKey]) {
      rows[i][4] = "duplicate";
      skipped++;
      continue;
    }
    seen[dedupeKey] = true;

    var prefilledUrl = buildRangelyPrefilledLink(formId, referenceCode, email);
    rows[i][3] = prefilledUrl;
    rows[i][4] = "generated";
    generated++;
  }

  sheet.getRange(2, 1, rows.length, 6).setValues(rows);
  Logger.log("Generated: " + generated + ", skipped: " + skipped);
}

function runGenerateAllPrefilledLinksBatch() {
  var formIdOrUrl = "PASTE_FORM_ID_OR_URL_HERE";
  var sheetIdOrUrl = "PASTE_SHEET_ID_OR_URL_HERE";
  var startSheetRow = 2; // Row 2 = first data row
  var batchSize = 120; // Increase/decrease as needed
  generatePrefilledLinksBatch(formIdOrUrl, sheetIdOrUrl, startSheetRow, batchSize);
}

function generatePrefilledLinksBatch(formIdOrUrl, sheetIdOrUrl, startSheetRow, batchSize) {
  var formId = extractGoogleId(formIdOrUrl);
  var sheetId = extractGoogleId(sheetIdOrUrl);
  var startRow = Math.max(2, Number(startSheetRow || 2));
  var size = Math.max(1, Number(batchSize || 100));

  var spreadsheet = SpreadsheetApp.openById(sheetId);
  var sheet = spreadsheet.getSheetByName("clubs");
  if (!sheet) throw new Error('Sheet "clubs" not found.');

  var lastRow = sheet.getLastRow();
  if (lastRow < startRow) {
    Logger.log("No rows to process from row " + startRow + ".");
    return;
  }

  var endRow = Math.min(lastRow, startRow + size - 1);
  var rowCount = endRow - startRow + 1;
  var rows = sheet.getRange(startRow, 1, rowCount, 6).getValues();

  // Open form once per batch for speed.
  var form = FormApp.openById(formId);
  var textItems = form
    .getItems(FormApp.ItemType.TEXT)
    .map(function (item) {
      return item.asTextItem();
    });
  var refItem = textItems.find(function (item) {
    return item.getTitle() === "Rangely reference code";
  });
  var emailItem = textItems.find(function (item) {
    return item.getTitle() === "Club contact email";
  });
  if (!refItem) throw new Error("Rangely reference code field not found.");
  if (!emailItem) throw new Error("Club contact email field not found.");

  var generated = 0;
  var skipped = 0;
  for (var i = 0; i < rows.length; i++) {
    var referenceCode = String(rows[i][0] || "").trim();
    var email = String(rows[i][1] || "").trim().toLowerCase();
    var existingUrl = String(rows[i][3] || "").trim();

    if (!referenceCode || !email) {
      rows[i][4] = "missing_data";
      skipped++;
      continue;
    }
    if (existingUrl) {
      rows[i][4] = rows[i][4] || "already_generated";
      skipped++;
      continue;
    }
    if (!email.includes("@")) {
      rows[i][4] = "invalid_email";
      skipped++;
      continue;
    }

    try {
      var response = form.createResponse();
      response.withItemResponse(refItem.createResponse(referenceCode));
      response.withItemResponse(emailItem.createResponse(email));
      rows[i][3] = response.toPrefilledUrl();
      rows[i][4] = "generated";
      generated++;
    } catch (error) {
      rows[i][4] = "error";
      rows[i][5] = String(error);
      skipped++;
    }
  }

  sheet.getRange(startRow, 1, rowCount, 6).setValues(rows);
  Logger.log(
    "Batch complete rows " +
      startRow +
      "-" +
      endRow +
      ". Generated: " +
      generated +
      ", skipped: " +
      skipped +
      "."
  );
  if (endRow < lastRow) {
    Logger.log("Next start row: " + (endRow + 1));
  } else {
    Logger.log("All rows processed.");
  }
}

function extractGoogleId(input) {
  var value = String(input || "").trim();
  if (!value) throw new Error("Missing ID/URL.");
  var match = value.match(/\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : value;
}

