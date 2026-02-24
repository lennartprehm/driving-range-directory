/// <reference path="../../shared/ts/jquery.d.ts" />
/// <reference path="../../shared/ts/knockout.d.ts" />
/// <reference path="../../shared/ts/ko.validation.d.ts" />
/// <reference path="../../shared/ts/ko.mapping.2.0.d.ts" />
var KnockoutControls;
(function (KnockoutControls) {
    moment.locale('en-GB');
    var ClubDto = /** @class */ (function () {
        function ClubDto(data) {
            var _this = this;
            this.TotalCount = ko.observable();
            this.ClubId = ko.observable();
            this.ClubName = ko.observable();
            this.ThumbnailImageSource = ko.observable();
            this.LocAddress1 = ko.observable();
            this.LocAddress2 = ko.observable();
            this.LocAddress3 = ko.observable();
            this.LocAddress4 = ko.observable();
            this.Phone = ko.observable();
            this.Latitude = ko.observable();
            this.Longitude = ko.observable();
            this.Email = ko.observable();
            this.FacilityDescription = ko.observable();
            this.Icons = ko.observable();
            this.GetDirectionsLink = ko.observable();
            this.ComputedAddress = ko.computed(function () {
                var self = _this;
                var address = "";
                if (!!self.LocAddress1())
                    address += self.LocAddress1();
                if (!!self.LocAddress2()) {
                    if (!!address)
                        address += ", ".concat(self.LocAddress2());
                    else
                        address += self.LocAddress2();
                }
                if (!!self.LocAddress3()) {
                    if (!!address)
                        address += ", ".concat(self.LocAddress3());
                    else
                        address += self.LocAddress3();
                }
                if (!!self.LocAddress4()) {
                    if (!!address)
                        address += ", ".concat(self.LocAddress4());
                    else
                        address += self.LocAddress4();
                }
                return address;
            }, this);
            var self = this;
            ko.mapping.fromJS(data, {}, self);
        }
        return ClubDto;
    }());
    var Region = /** @class */ (function () {
        function Region() {
            this.RegionName = ko.observable();
        }
        return Region;
    }());
    var FacilityType = /** @class */ (function () {
        function FacilityType() {
            this.FacilityTypeId = ko.observable();
            this.TypeName = ko.observable();
        }
        return FacilityType;
    }());
    var EgClubSearch = /** @class */ (function () {
        function EgClubSearch() {
            this.memberId = ko.observable();
            this.memberUid = ko.observable();
            this.memberFirstName = ko.observable();
            this.memberFullName = ko.observable();
            this.pageControlId = ko.observable();
            this.pageId = ko.observable();
            this.clubFolderPath = ko.observable();
            this.clubWebsiteId = ko.observable();
            this.detailPage = ko.observable();
            this.defaultImageThumbnail = ko.observable();
            this.googleMapApiKey = ko.observable();
            this.isDebugMode = ko.observable(false);
            this.geolocationLatitude = ko.observable(null);
            this.geolocationLongitude = ko.observable(null);
            this.keyword = ko.observable();
            this.resultsPage = ko.observable();
            this.pageNumber = ko.observable(1);
            this.pageSize = ko.observable(12);
            this.totalPages = ko.observable();
            this.filtersVisible = ko.observable(true);
            this.iconsVisible = ko.observable(false);
            this.isLoading = ko.observable(false);
            this.clubs = ko.observableArray([]);
            this.regions = ko.observableArray();
            this.selectedRegion = ko.observable();
            this.courseTypes = ko.observableArray();
            this.selectedCourseType = ko.observable();
            this.amenities = ko.observableArray();
            this.isSelectedAmenity = ko.observable(false);
            this.isSelectedAmenityVisible = ko.observable(false);
            this.selectAllAmenities = ko.observable();
            this.checkedAmenities = ko.observableArray();
            this.selectedAmenities = ko.observableArray();
            this.programmes = ko.observableArray();
            this.isSelectedProgramme = ko.observable(false);
            this.isSelectedProgrammeVisible = ko.observable(false);
            this.selectAllProgrammes = ko.observable();
            this.checkedProgrammes = ko.observableArray();
            this.selectedProgrammes = ko.observableArray();
            this.holes = ko.observableArray([6, 9, 12, 18, 27, 36]);
            this.selectedHole = ko.observable();
            var self = this;
            var debug = GetParameterValues('debug');
            if (debug == "1")
                self.isDebugMode(true);
            $(document).ready(function () {
                $(window).keydown(function (event) {
                    if ((event.keyCode == 13)) {
                        event.preventDefault();
                        return false;
                    }
                });
                self.getRegions();
                self.getFacilityTypes();
            });
            self.checkedAmenities.subscribe(function (changes) {
                changes.forEach(function (change) {
                    var match = ko.utils.arrayFirst(self.amenities(), function (item) {
                        return item.FacilityTypeId() === change.value;
                    });
                    if (change.status === 'added') {
                        self.selectedAmenities.push(match.TypeName());
                    }
                    else if (change.status === 'deleted') {
                        var index = self.selectedAmenities.indexOf(match.TypeName());
                        if (index > -1) {
                            self.selectedAmenities.splice(index, 1);
                        }
                    }
                });
            }, null, "arrayChange");
            self.isSelectedAmenity.subscribe(function (val) {
                if (val) {
                    self.isSelectedAmenityVisible(true);
                }
                else {
                    setTimeout(function () {
                        self.isSelectedAmenityVisible(false);
                    }, 50);
                }
            });
            self.selectAllAmenities = ko.computed({
                read: function () {
                    return self.checkedAmenities().length == self.amenities().length;
                },
                write: function (val) {
                    if (val)
                        self.checkedAmenities(self.amenities().map(function (item) { return item.FacilityTypeId(); }));
                    else
                        self.checkedAmenities.removeAll();
                },
                owner: self
            });
            self.checkedProgrammes.subscribe(function (changes) {
                changes.forEach(function (change) {
                    var match = ko.utils.arrayFirst(self.programmes(), function (item) {
                        return item.FacilityTypeId() === change.value;
                    });
                    if (change.status === 'added') {
                        self.selectedProgrammes.push(match.TypeName());
                    }
                    else if (change.status === 'deleted') {
                        var index = self.selectedProgrammes.indexOf(match.TypeName());
                        if (index > -1) {
                            self.selectedProgrammes.splice(index, 1);
                        }
                    }
                });
            }, null, "arrayChange");
            self.isSelectedProgramme.subscribe(function (val) {
                if (val) {
                    self.isSelectedProgrammeVisible(true);
                }
                else {
                    setTimeout(function () {
                        self.isSelectedProgrammeVisible(false);
                    }, 50);
                }
            });
            self.selectAllProgrammes = ko.computed({
                read: function () {
                    return self.checkedProgrammes().length == self.programmes().length;
                },
                write: function (val) {
                    if (val)
                        self.checkedProgrammes(self.programmes().map(function (item) { return item.FacilityTypeId(); }));
                    else
                        self.checkedProgrammes.removeAll();
                },
                owner: self
            });
        }
        EgClubSearch.prototype.onAfterBound = function () {
            var self = this;
            var placeKeyword = GetParameterValues('placekeyword');
            if (!!placeKeyword) {
                self.filtersVisible(false);
                self.keyword(decodeURI(placeKeyword));
                self.getGeolocationAndSearch();
            }
            else {
                self.clubSearch(false);
            }
        };
        EgClubSearch.prototype.getRegions = function () {
            var self = this;
            $.ajax({
                type: "GET",
                dataType: "json",
                contentType: "application/json",
                url: "/api/clubs/GetRegionsForFindAndPlay"
            }).done(function (result) {
                ko.mapping.fromJS(result, {}, self.regions);
            }).fail(function (request, status, error) { console.log(error); });
        };
        EgClubSearch.prototype.getFacilityTypes = function () {
            var self = this;
            $.ajax({
                type: "GET",
                dataType: "json",
                contentType: "application/json",
                url: "/api/clubs/GetFacilityTypes?facilityTypeGroupId=1"
            }).done(function (result) {
                var amenities = ko.utils.arrayFilter(result, function (item) { return item.FacilityTypeGroupId == 1; });
                ko.mapping.fromJS(amenities, {}, self.amenities);
                var courseTypes = ko.utils.arrayFilter(result, function (item) { return item.FacilityTypeGroupId == 2; });
                ko.mapping.fromJS(courseTypes, {}, self.courseTypes);
                var programmes = ko.utils.arrayFilter(result, function (item) { return item.FacilityTypeGroupId == 3; });
                ko.mapping.fromJS(programmes, {}, self.programmes);
            }).fail(function (request, status, error) { console.log(error); });
        };
        EgClubSearch.prototype.search = function (d, e) {
            var self = this;
            if (self.isDebugMode())
                console.log('search function');
            if (e.keyCode == 13) {
                e.preventDefault();
                self.getGeolocationAndSearch();
            }
        };
        EgClubSearch.prototype.getGeolocationAndSearch = function () {
            var self = this;
            self.pageNumber(1);
            if (!!self.keyword()) {
                if (self.isDebugMode())
                    console.log('locating...');
                var geocoder = new google.maps.Geocoder;
                geocoder.geocode({
                    address: self.keyword(),
                    componentRestrictions: {
                        country: "UK"
                    }
                }, function (results, status) {
                    if (self.isDebugMode() && results != null) {
                        console.log('results', results);
                    }
                    if (status.toString() === "OK") {
                        console.log('geocoder top result:');
                        console.log('formatted_address:', results[0].formatted_address);
                        console.log('lat:', results[0].geometry.location.lat());
                        console.log('lng:', results[0].geometry.location.lng());
                        if (results[0].formatted_address == "United Kingdom")
                            console.log("The result 'United Kingdom' is too broad so these coordinates won't be used to filter the clubs.");
                        console.log('--------------');
                    }
                    if (status.toString() === "OK" && results[0].formatted_address != "United Kingdom") { // exclude the result "United Kingdom" bec. it is too broad
                        self.geolocationLatitude(results[0].geometry.location.lat());
                        self.geolocationLongitude(results[0].geometry.location.lng());
                    }
                    else {
                        self.geolocationLatitude(null);
                        self.geolocationLongitude(null);
                    }
                    self.clubSearch(true, "filters");
                });
            }
            else { // no search text
                self.geolocationLatitude(null);
                self.geolocationLongitude(null);
                self.clubSearch(true, "filters");
            }
        };
        EgClubSearch.prototype.clubSearch = function (scrollToTop, scrollPosition, animationDuration) {
            if (scrollToTop === void 0) { scrollToTop = false; }
            if (scrollPosition === void 0) { scrollPosition = "results"; }
            if (animationDuration === void 0) { animationDuration = 500; }
            var self = this;
            if (self.isDebugMode())
                console.log('searching for clubs...');
            self.isLoading(true);
            if (self.isDebugMode())
                console.log('keyword', self.keyword());
            var trimmedKeyword = self.keyword();
            if (trimmedKeyword != null)
                trimmedKeyword = trimmedKeyword.toLowerCase().replace('golf club', '').trim();
            if (trimmedKeyword != null && trimmedKeyword.trim() == "")
                trimmedKeyword = null;
            if (self.isDebugMode())
                console.log('trimmedKeyword', trimmedKeyword);
            if (self.isDebugMode()) {
                console.log('--------------');
                console.log('keyword', trimmedKeyword);
                console.log('region', self.selectedRegion());
                console.log('geolocationLatitude', self.geolocationLatitude());
                console.log('geolocationLongitude', self.geolocationLongitude());
                console.log('selectedHole', self.selectedHole());
                console.log('checkedAmenities', self.checkedAmenities());
                console.log('checkedProgrammes', self.checkedProgrammes());
                console.log('selectedCourseType', self.selectedCourseType());
                console.log('pageNumber', self.pageNumber());
                console.log('pageSize', self.pageSize());
                console.log('--------------');
            }
            $.ajax({
                type: "POST",
                dataType: "json",
                contentType: "application/json",
                url: "/api/clubs/ClubSearch",
                data: JSON.stringify({
                    "keyword": trimmedKeyword,
                    "regionName": self.selectedRegion(),
                    "userLatitude": self.geolocationLatitude(),
                    "userLongitude": self.geolocationLongitude(),
                    "numberOfHoles": self.selectedHole(),
                    "amenityIds": self.checkedAmenities(),
                    "programmeIds": self.checkedProgrammes(),
                    "courseTypeId": self.selectedCourseType(),
                    "pageNumber": self.pageNumber(),
                    "pageSize": self.pageSize()
                })
            }).done(function (result) {
                if (scrollToTop && scrollPosition == "filters") {
                    self.scrollToTopOfFilters(animationDuration);
                }
                else if (scrollToTop && scrollPosition == "results") {
                    self.scrollToTopOfResults(animationDuration);
                }
                ko.mapping.fromJS(result, {
                    create: function (options) {
                        return new ClubDto(options.data);
                    }
                }, self.clubs);
                ko.utils.arrayForEach(self.clubs(), function (item) {
                    var description = !!item.FacilityDescription() ? item.FacilityDescription().replace(/(<\/?(?:p)[^>]*>)|<[^>]+>/ig, '$1') : null;
                    if (!!description && description.length > 300) {
                        item.FacilityDescription("".concat(description.substring(0, 299), "..."));
                    }
                });
                if (!!result && result.length > 0) {
                    self.totalPages(self.clubs() && self.clubs().length > 0 ?
                        Math.ceil(self.clubs()[0].TotalCount() / self.pageSize()) : 0);
                }
                self.isLoading(false);
                setTimeout(function () {
                    revealArticles();
                }, 20);
            }).fail(function (request, status, error) { console.log(error); });
        };
        EgClubSearch.prototype.scrollToTopOfFilters = function (animationDuration) {
            $('html,body').animate({ scrollTop: $('.club-search--searchbox').position().top - 70 }, animationDuration, 'swing');
        };
        EgClubSearch.prototype.scrollToTopOfResults = function (animationDuration) {
            $('html,body').animate({ scrollTop: $('.club-search__filters').offset().top + $('.club-search__filters').height() }, animationDuration, 'swing');
        };
        EgClubSearch.prototype.reset = function () {
            var self = this;
            self.pageNumber(1);
            self.keyword(null);
            self.selectedRegion(null);
            self.selectedCourseType(null);
            self.selectedHole(null);
            self.checkedAmenities([]);
            self.checkedProgrammes([]);
            self.geolocationLatitude(null);
            self.geolocationLongitude(null);
            self.clubSearch(false);
        };
        EgClubSearch.prototype.nextPage = function () {
            var self = this;
            self.pageNumber(self.pageNumber() + 1);
            self.clubSearch(true, "results", 0);
        };
        EgClubSearch.prototype.previousPage = function () {
            var self = this;
            self.pageNumber(self.pageNumber() - 1);
            self.clubSearch(true, "results", 0);
        };
        EgClubSearch.prototype.getPageUrl = function (pageName) {
            if (!!pageName)
                return pageName.replace(/\s+/g, '-').toLowerCase();
        };
        return EgClubSearch;
    }());
    KnockoutControls.EgClubSearch = EgClubSearch;
})(KnockoutControls || (KnockoutControls = {}));
var dg_clientside_controls = dg_clientside_controls || {};
dg_clientside_controls["eg-club-search"] = KnockoutControls.EgClubSearch;
