// middleware.js

module.exports.isLoggedIn = (req, res, next) => {
    // console.log(req.user); // Corrected typo here
    if (!req.isAuthenticated()) {
        // Save the original URL to the session before redirecting to login
        req.session.redirectUrl = req.originalUrl;
        req.flash("error", "You must be logged in to create listings.");
        return res.redirect('/login');
    }
    next();
};

module.exports.saveRedirectUrl = (req, res, next) => {
    if (req.session.redirectUrl) {
        // Move the URL from the session to res.locals
        res.locals.redirectUrl = req.session.redirectUrl;
        // The session's redirectUrl is no longer needed, so it is deleted
        delete req.session.redirectUrl;
    }
    next();
};
//to save redirect url (req.originalurl in local variable as passport will rest it to null after login)
module.exports.saveRedirectUrl=(req,res,next)=>{
  if(req.session.redirectUrl){
    res.locals.redirectUrl=req.session.redirectUrl;
  }
  next();
};

module.exports.saveRedirectUrl=(req,res,next)=>{
  if (req.session.redirectUrl){
    res.locals.redirectUrl=req.session.redirectUrl;
  }
  next();
};