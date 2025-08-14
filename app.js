if(process.env.NODE_ENV!="production"){
require("dotenv").config();
}

const express = require('express');
const app = express();
const mongoose = require('mongoose');
const Listing = require('./models/listing'); // This is where the Listing model is defined and made available to all routes in this file.
const path = require('path');
const methodOverride = require('method-override');
const ejsMate = require('ejs-mate');
const wrapAsync = require('./utils/wrapAsync.js');
const ExpressError = require('./utils/ExpressError.js');
const { listingSchema } = require('./schema.js');
const Review = require('./models/review.js');
const session = require("express-session");
const flash = require("connect-flash");
const passport = require("passport");
const LocalStrategy = require("passport-local");
const User = require("./models/user.js");
const {isLoggedIn}=require("./middleware.js")
// Assuming you have a separate router for users
const userRouter = require("./routes/user.js");
const multer=require("multer");
const{storage}=require("./cloudConfig.js");
const upload=multer({storage});
;
//if we want we can connect to online db
//const dbUrl=process.env.ATLASDB_URL;



main()
  .then(() => {
    console.log("connected to MongoDB");
  })
  .catch(err => {
    console.error("Error connecting to MongoDB", err);
  });

async function main() {
  //mongo_url should NOT be in inverted commas inside mongoose.connect function
  await mongoose.connect(process.env.MONGO_URL);
  //for mongoatlas cloud db replace MONGO_URL with dbUrl
  //await mongoose.connect(dbUrl);
}

//setting the view engine to ejs
//ejs is a templating engine that allows us to write HTML with embedded JavaScript
app.set('view engine', 'ejs');
//set the views directory to the 'views' folder
app.set('views', path.join(__dirname, 'views'));
//to parse the body of the request
app.use(express.urlencoded({ extended: true }));
//to use static files like css,js,images
app.use(express.static(path.join(__dirname, '/public')));
//to use method override for PUT and DELETE requests
//method-override is a middleware that allows us to use PUT and DELETE requests in forms
app.use(methodOverride('_method'));
//to use ejs-mate as the engine for ejs
//ejs-mate is a layout engine for ejs that allows us to use layouts and partials
//it is used to avoid repetition of code in ejs files 
app.engine('ejs', ejsMate);

//session handling and flash message
const sessionOptions = {
  secret: process.env.SECRET,
  resave: false,
  saveUninitialized: true,
  cookie: {
    expires: Date.now() + 1000 * 60 * 60 * 24 * 7,
    maxAge: 1000 * 60 * 60 * 24 * 7,
    //for cross-scripting attcks
    httpOnly: true,
  }
};

app.use(session(sessionOptions));
//using connect-flash to display flash messages
//we need to use flash before routes
app.use(flash());

//passport authentication
//initializing passport
app.use(passport.initialize());
//to identify series of req or Browse webpages are done by asingle user in a session or by different users
app.use(passport.session());

// THIS MIDDLEWARE IS CRUCIAL AND MUST COME AFTER app.use(passport.session()) AND BEFORE YOUR ROUTES
// It makes the flash messages and the current user available in res.locals for all EJS templates
app.use((req, res, next) => {
  res.locals.success = req.flash("success");
  res.locals.error = req.flash("error");
  // Now, `req.user` will be properly populated if a user is logged in
  res.locals.currUser = req.user;
  next();
});

passport.use(new LocalStrategy(User.authenticate()));
//storing user related info. in the session is serialization
passport.serializeUser(User.serializeUser());
//destoring user related info from session is deserialization
passport.deserializeUser(User.deserializeUser());

// ROUTE HANDLERS
// All of your routes should come after the middleware that sets res.locals
// Your user routes
app.use("/", userRouter);

//joi schema validation middleware
const validateListing = (req, res, next) => {
  let { error } = listingSchema.validate(req.body);
  if (error) {
    const msg = error.details.map(el => el.message).join(',');
    throw new ExpressError(400, msg);
  } else {
    next();
  }
};



//INDEX ROUTE
app.get('/listings', async (req, res) => {
  let allListings = await Listing.find({});
  res.render('listings/index.ejs', { allListings });
});


//new ROUTE(get request)
//if read route is written first then it will take 'new ' as an id so it should be written after create route so that create route will be executed first
app.get('/listings/new',isLoggedIn, (req, res) => {
 res.render('listings/new.ejs');
  
});

//CREATE ROUTE (post request)
// IMPORTANT: pass req.body.listing, not req.body, to Mongoose model
/*
app.post('/listings',isLoggedIn, validateListing, wrapAsync(async (req, res) => {
  // Debugging - log req.body to verify structure
  console.log('req.body:', req.body);
  console.log('req.body.listing:', req.body.listing);


  // create new listing from nested "listing" object in req.body
  let newListing = new Listing(req.body.listing);
  await newListing.save();

  //flash msg
  req.flash("success", "New Listing Created! ");
  res.redirect('/listings');
}));*/

app.post(
  '/listings',
  isLoggedIn,
  upload.single('listing[image]'),
  validateListing,
  wrapAsync(async (req, res) => {
    // Extract URL and filename from the uploaded file
    const url = req.file.path;
    const filename = req.file.filename;

    // Create a new listing and save it to MongoDB
    const listing = new Listing({
      ...req.body.listing, // assuming other listing fields are sent in req.body.listing
      image: {
        url: url,
        filename: filename
      }
    });

    await listing.save();

    req.flash('success', 'New Listing Created!');
    res.redirect('/listings');
  })
);


//EDIT ROUTE
app.get('/listings/:id/edit',isLoggedIn, wrapAsync(async (req, res) => {
  let { id } = req.params;
  const listing = await Listing.findById(id);
  res.render('listings/edit.ejs', { listing });
}));

//UPDATE ROUTE(put request)
app.put('/listings/:id', validateListing, wrapAsync(async (req, res) => {
  let { id } = req.params;
  // Again, update with nested req.body.listing object
  await Listing.findByIdAndUpdate(id, req.body.listing);
  req.flash("success", "Listing Updated! ");
  res.redirect(`/listings/${id}`);
}));

//READ/SHOW ROUTE
app.get('/listings/:id', wrapAsync(async (req, res) => {
  let { id } = req.params;
  const listing = await Listing.findById(id);

  if (!listing) {
    req.flash("err", "Listing,you requested for doesn't exist");
    res.redirect("/listings");
  }

  res.render("listings/show.ejs", { listing });
}));

app.delete('/listings/:id', isLoggedIn,wrapAsync(async (req, res) => {
  let { id } = req.params;
  let delList = await Listing.findByIdAndDelete(id);
  console.log(delList);
  req.flash("success", " Listing Deleted! ");
  res.redirect('/listings');
}));

//Since reviews are part of listings, we can create a route to add reviews to a listing
//This route will be used to add a review to a specific listing
//REVIEWS
//POST ROUTE
app.post("/listings/:id/reviews", wrapAsync(async (req, res) => {
  let listing = await Listing.findById(req.params.id);
  let newReview = new Review(req.body.review);
  listing.reviews.push(newReview);
  await newReview.save();
  await listing.save();
  req.flash("success", "New Review Created! ");
  console.log("Review added successfully");
  //res.send("Review added successfully");
  res.redirect(`/listings/${listing._id}`)
}));

//app.all is used to handle all HTTP methods for a specific route and star means it will match all routes
////this is used to handle 404 errors for all routes that are not defined
//if the route by user doesn't match any of the above routes then it will go to this route
/*app.all('*', (req, res, next) => {
  next(new ExpressError(404, 'Page Not Found'));
});*/

app.use((req, res, next) => {
  next(new ExpressError(404, 'Page Not Found'));
});
//custom error handling middleware
app.use((err, req, res, next) => {
  let { statusCode = 500, message = "Something went wrong!" } = err;
  // res.send('Something went wrong');
  // res.status(statusCode).send(messgae);
  res.status(statusCode).render('error.ejs', { message });//rendering the error.ejs file with statusCode and message
});

app.listen(8080, () => {
  console.log('server is listening on port 8080');
});